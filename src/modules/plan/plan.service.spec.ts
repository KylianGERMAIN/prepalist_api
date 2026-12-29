import { BadRequestException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { PlanService } from './plan.service';
import { MealSlot, PlanSlot } from './entities/plan-slot.entity';
import { Plan } from './entities/plan.entity';
import { ShoppingListItem } from '../shopping-list/entities/shopping-list-item.entity';
import { reconcileDerived } from '../shopping-list/derived-items';

jest.mock('../shopping-list/derived-items', () => ({
  lockPlan: jest.fn(),
  reconcileDerived: jest.fn(),
}));

const meal = (id: string, tags: string[] = []) => ({
  id,
  rating: 3,
  tags,
  ingredientCount: 1,
});

const slot = (
  id: string,
  dayIndex: number,
  s: MealSlot,
  mealId: string | null = null,
  away = false,
) => ({ id, dayIndex, slot: s, mealId, servings: 1, away });

const planOf = (slots: unknown[]) => ({
  id: 'p1',
  userId: 'u1',
  startDate: '2026-06-30',
  dayCount: 7,
  slots,
});

describe('PlanService', () => {
  let service: PlanService;
  let plans: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    manager: { transaction: jest.Mock };
  };
  let slots: { create: jest.Mock; save: jest.Mock; update: jest.Mock };
  let meals: { find: jest.Mock; findOne: jest.Mock };
  let users: { findById: jest.Mock };
  let state: { attachFor: jest.Mock };
  let manager: {
    update: jest.Mock;
    delete: jest.Mock;
    save: jest.Mock;
    findOneByOrFail: jest.Mock;
  };
  let transaction: jest.Mock;

  beforeEach(() => {
    manager = {
      update: jest.fn(),
      delete: jest.fn(),
      save: jest.fn(),
      findOneByOrFail: jest.fn(),
    };
    jest.mocked(reconcileDerived).mockClear();
    transaction = jest.fn(
      async (cb: (m: unknown) => unknown) => cb(manager) as unknown,
    );
    plans = {
      findOne: jest.fn(),
      create: jest.fn((x: unknown) => ({ ...(x as object) })),
      save: jest.fn((x: unknown) => x),
      manager: { transaction },
    };
    slots = {
      create: jest.fn((x: unknown) => ({ ...(x as object) })),
      save: jest.fn((x: unknown) => x),
      update: jest.fn(),
    };
    meals = { find: jest.fn().mockResolvedValue([]), findOne: jest.fn() };
    users = { findById: jest.fn().mockResolvedValue({ shoppingDay: 2 }) };
    state = { attachFor: jest.fn((_: unknown, meals: unknown) => meals) };
    service = new PlanService(
      plans as never,
      slots as never,
      meals as never,
      state as never,
      users as never,
    );
  });

  describe('ensureForUser', () => {
    it('renvoie le plan existant sans en créer un second', async () => {
      plans.findOne.mockResolvedValue(planOf([]));
      const res = await service.ensureForUser('u1');
      expect(res.id).toBe('p1');
      expect(plans.save).not.toHaveBeenCalled();
    });

    it('cherche par utilisateur seul : aucune date en critère', async () => {
      plans.findOne.mockResolvedValue(planOf([]));
      await service.ensureForUser('u1');
      expect(plans.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'u1' } }),
      );
    });

    it('charge les repas des créneaux sans leurs ingrédients', async () => {
      plans.findOne.mockResolvedValue(planOf([]));
      await service.ensureForUser('u1');
      expect(plans.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ relations: { slots: { meal: true } } }),
      );
    });

    it('crée un plan de 7 jours × 2 créneaux au premier accès', async () => {
      plans.findOne.mockResolvedValue(null);
      await service.ensureForUser('u1');
      const created = plans.create.mock.calls[0][0] as {
        slots: { dayIndex: number; slot: MealSlot }[];
        dayCount: number;
      };
      expect(created.dayCount).toBe(7);
      expect(created.slots).toHaveLength(14);
      expect(created.slots.map((s) => s.dayIndex)).toEqual([
        0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
      ]);
      // Jour 0 = jour de courses, midi inclus : le modèle est symétrique.
      expect(created.slots[0].slot).toBe(MealSlot.LUNCH);
      expect(created.slots[1].slot).toBe(MealSlot.DINNER);
    });

    it('relit le plan gagnant au lieu de propager un conflit d’unicité', async () => {
      // Deux requêtes concurrentes passent le findOne avant l'insert : la seconde
      // se fait rejeter en 23505 et doit rendre le plan créé par la première.
      const winner = planOf([]);
      plans.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(winner);
      plans.save.mockRejectedValueOnce(
        new QueryFailedError('insert', [], {
          code: '23505',
        } as unknown as Error),
      );
      const res = await service.ensureForUser('u1');
      expect(res).toBe(winner);
    });

    it('propage une erreur d’écriture qui n’est pas un conflit d’unicité', async () => {
      plans.findOne.mockResolvedValue(null);
      plans.save.mockRejectedValue(new Error('disk full'));
      await expect(service.ensureForUser('u1')).rejects.toThrow('disk full');
    });

    it('ancre startDate sur le dernier jour de courses de l’utilisateur', async () => {
      plans.findOne.mockResolvedValue(null);
      users.findById.mockResolvedValue({ shoppingDay: 2 }); // mardi
      await service.ensureForUser('u1');
      const { startDate } = plans.create.mock.calls[0][0] as {
        startDate: string;
      };
      // Un mardi, quelle que soit la date du jour où tourne le test.
      expect(new Date(`${startDate}T00:00:00Z`).getUTCDay()).toBe(2);
    });
  });

  describe('generate', () => {
    it('refuse de générer sans aucune recette', async () => {
      plans.findOne.mockResolvedValue(planOf([]));
      meals.find.mockResolvedValue([]);
      await expect(service.generate('u1')).rejects.toThrow(BadRequestException);
    });

    it('préserve les créneaux déjà assignés et ne remplit que les vides', async () => {
      const assigned = slot('s1', 0, MealSlot.LUNCH, 'm-fixed');
      const empty = slot('s2', 0, MealSlot.DINNER);
      plans.findOne.mockResolvedValue(planOf([assigned, empty]));
      meals.find.mockResolvedValue([meal('m1')]);

      await service.generate('u1');

      const saved = manager.save.mock.calls[0][1] as { id: string }[];
      expect(saved.map((s) => s.id)).toEqual(['s2']);
      expect(assigned.mealId).toBe('m-fixed');
    });

    it('ne remplit pas un créneau marqué dehors', async () => {
      const away = slot('s1', 0, MealSlot.LUNCH, null, true);
      const empty = slot('s2', 0, MealSlot.DINNER);
      plans.findOne.mockResolvedValue(planOf([away, empty]));
      meals.find.mockResolvedValue([meal('m1')]);

      await service.generate('u1');

      expect(away.mealId).toBeNull();
      const saved = manager.save.mock.calls[0][1] as { id: string }[];
      expect(saved.map((s) => s.id)).toEqual(['s2']);
    });

    it('n’écrit que les colonnes id et mealId des créneaux modifiés', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      meals.find.mockResolvedValue([meal('m1')]);

      await service.generate('u1');

      const saved = manager.save.mock.calls[0][1] as Record<string, unknown>[];
      expect(Object.keys(saved[0]).sort()).toEqual(['id', 'mealId']);
    });

    it('recalcule la liste dans la transaction qui écrit les créneaux', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      meals.find.mockResolvedValue([meal('m1')]);

      await service.generate('u1');

      expect(transaction).toHaveBeenCalledTimes(1);
      expect(reconcileDerived).toHaveBeenCalledWith(manager, 'p1');
    });

    it('trie les créneaux avant de générer, quel que soit l’ordre rendu par la base', async () => {
      // `plan.slots` vient d'un SELECT sans ORDER BY : le tri interne porte la
      // règle des restes. Entrée volontairement désordonnée.
      const nextLunch = slot('s2', 1, MealSlot.LUNCH);
      const dinner = slot('s1', 0, MealSlot.DINNER, 'm-dinner');
      plans.findOne.mockResolvedValue(planOf([nextLunch, dinner]));
      meals.find.mockResolvedValue([meal('m1')]);
      const random = jest.spyOn(Math, 'random').mockReturnValue(0);

      await service.generate('u1');

      expect(nextLunch.mealId).toBe('m-dinner');
      random.mockRestore();
    });

    it('ne reporte aucun reste sur le jour 0 (pas de jour −1)', async () => {
      const lunch = slot('s1', 0, MealSlot.LUNCH);
      const dinner = slot('s2', 0, MealSlot.DINNER);
      plans.findOne.mockResolvedValue(planOf([lunch, dinner]));
      meals.find.mockResolvedValue([meal('m1')]);
      const random = jest.spyOn(Math, 'random').mockReturnValue(0);

      await service.generate('u1');

      // Le midi du jour 0 est tiré, pas hérité d'un dîner inexistant.
      expect(lunch.mealId).toBe('m1');
      random.mockRestore();
    });

    const fullWeek = () =>
      Array.from({ length: 7 }, (_, day) => [
        slot(`l${day}`, day, MealSlot.LUNCH),
        slot(`d${day}`, day, MealSlot.DINNER),
      ]).flat();
    const catalogue = [
      meal('quiche', ['tarte']),
      meal('flambée', ['tarte']),
      ...Array.from({ length: 20 }, (_, i) => meal(`m${i}`)),
    ];

    it('pose exactement une tarte par semaine, restes compris', async () => {
      meals.find.mockResolvedValue(catalogue);
      for (let run = 0; run < 50; run++) {
        const week = fullWeek();
        plans.findOne.mockResolvedValue(planOf(week));

        await service.generate('u1');

        const tartes = new Set(
          week.map((s) => s.mealId).filter((id) => !id?.startsWith('m')),
        );
        expect(tartes.size).toBe(1);
      }
    });

    it('n’ajoute pas de tarte quand le plan en a déjà une', async () => {
      const [first, ...rest] = fullWeek();
      const chosen = { ...first, mealId: 'quiche', meal: catalogue[0] };
      plans.findOne.mockResolvedValue(planOf([chosen, ...rest]));
      meals.find.mockResolvedValue(catalogue);

      await service.generate('u1');

      expect(rest.every((s) => s.mealId?.startsWith('m'))).toBe(true);
    });

    it('ne prend pas un dîner dehors pour des restes', async () => {
      const dinner = slot('s1', 0, MealSlot.DINNER, null, true);
      const nextLunch = slot('s2', 1, MealSlot.LUNCH);
      plans.findOne.mockResolvedValue(planOf([dinner, nextLunch]));
      meals.find.mockResolvedValue([meal('m1')]);
      const random = jest.spyOn(Math, 'random').mockReturnValue(0);

      await service.generate('u1');

      expect(dinner.mealId).toBeNull();
      expect(nextLunch.mealId).toBe('m1');
      random.mockRestore();
    });

    it('peut reprendre le dîner du jour J au déjeuner du jour J+1 (restes)', async () => {
      const dinner = slot('s1', 0, MealSlot.DINNER, 'm-dinner');
      const nextLunch = slot('s2', 1, MealSlot.LUNCH);
      plans.findOne.mockResolvedValue(planOf([dinner, nextLunch]));
      meals.find.mockResolvedValue([meal('m1')]);
      // Force le tirage "restes" (probabilité 0.5).
      const random = jest.spyOn(Math, 'random').mockReturnValue(0);

      await service.generate('u1');

      expect(nextLunch.mealId).toBe('m-dinner');
      random.mockRestore();
    });
  });

  describe('updateSlot', () => {
    it('404 quand le créneau n’appartient pas au plan de l’utilisateur', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await expect(
        service.updateSlot('u1', 'inconnu', { servings: 2 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('refuse un mealId inexistant', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      meals.findOne.mockResolvedValue(null);
      await expect(
        service.updateSlot('u1', 's1', { mealId: 'nope' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('accepte mealId null pour vider le créneau, sans vérifier de repas', async () => {
      plans.findOne.mockResolvedValue(
        planOf([slot('s1', 0, MealSlot.LUNCH, 'm1')]),
      );
      await service.updateSlot('u1', 's1', { mealId: null });
      expect(meals.findOne).not.toHaveBeenCalled();
      expect(manager.update).toHaveBeenCalledWith(PlanSlot, 's1', {
        mealId: null,
        away: false,
      });
    });

    it('recalcule la liste dans la même transaction que l’écriture', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await service.updateSlot('u1', 's1', { servings: 3 });
      expect(transaction).toHaveBeenCalledTimes(1);
      expect(reconcileDerived).toHaveBeenCalledWith(manager, 'p1');
    });

    it('écrit aussi le créneau suivant dans la même transaction', async () => {
      plans.findOne.mockResolvedValue(
        planOf([
          slot('s1', 0, MealSlot.LUNCH),
          slot('s2', 0, MealSlot.DINNER, 'm-old'),
        ]),
      );
      meals.findOne.mockResolvedValue({ id: 'm1' });
      manager.findOneByOrFail.mockResolvedValue({ mealId: 'm1', servings: 1 });

      await service.updateSlot('u1', 's1', { mealId: 'm1', alsoNext: true });

      expect(transaction).toHaveBeenCalledTimes(1);
      expect(manager.update).toHaveBeenCalledWith(PlanSlot, 's2', {
        mealId: 'm1',
        servings: 1,
        away: false,
      });
    });

    it('recopie l’état relu sous le verrou, pas celui lu avant', async () => {
      plans.findOne.mockResolvedValue(
        planOf([
          slot('s1', 0, MealSlot.LUNCH, 'm-stale'),
          slot('s2', 0, MealSlot.DINNER),
        ]),
      );
      manager.findOneByOrFail.mockResolvedValue({
        mealId: 'm-now',
        servings: 4,
      });

      await service.updateSlot('u1', 's1', { servings: 4, alsoNext: true });

      expect(manager.update).toHaveBeenCalledWith(PlanSlot, 's2', {
        mealId: 'm-now',
        servings: 4,
        away: false,
      });
    });

    it('refuse de reporter un créneau vide', async () => {
      plans.findOne.mockResolvedValue(
        planOf([slot('s1', 0, MealSlot.LUNCH), slot('s2', 0, MealSlot.DINNER)]),
      );
      manager.findOneByOrFail.mockResolvedValue({ mealId: null, servings: 1 });

      await expect(
        service.updateSlot('u1', 's1', { alsoNext: true }),
      ).rejects.toThrow(BadRequestException);
      expect(manager.update).not.toHaveBeenCalledWith(
        PlanSlot,
        's2',
        expect.anything(),
      );
    });

    it('refuse alsoNext sur le dernier dîner sans ouvrir de transaction', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 6, MealSlot.DINNER)]));
      meals.findOne.mockResolvedValue({ id: 'm1' });

      await expect(
        service.updateSlot('u1', 's1', { mealId: 'm1', alsoNext: true }),
      ).rejects.toThrow(BadRequestException);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('n’écrit rien pour un patch vide', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await service.updateSlot('u1', 's1', {});
      expect(transaction).not.toHaveBeenCalled();
    });
  });

  describe('moveSlot', () => {
    it('404 si un des créneaux n’est pas dans le plan', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await expect(service.moveSlot('u1', 's1', 'ailleurs')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.moveSlot('u1', 'ailleurs', 's1')).rejects.toThrow(
        NotFoundException,
      );
      expect(transaction).not.toHaveBeenCalled();
    });

    it('n’écrit rien vers le même créneau', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await service.moveSlot('u1', 's1', 's1');
      expect(transaction).not.toHaveBeenCalled();
    });

    it('échange le contenu relu sous le verrou, sans réconcilier', async () => {
      plans.findOne.mockResolvedValue(
        planOf([slot('s1', 0, MealSlot.LUNCH), slot('s2', 0, MealSlot.DINNER)]),
      );
      manager.findOneByOrFail.mockImplementation(
        (_: unknown, { id }: { id: string }) =>
          id === 's1'
            ? { id, mealId: 'm1', servings: 2, away: false }
            : { id, mealId: null, servings: 1, away: true },
      );

      await service.moveSlot('u1', 's1', 's2');

      expect(manager.update).toHaveBeenCalledWith(PlanSlot, 's1', {
        mealId: null,
        servings: 1,
        away: true,
      });
      expect(manager.update).toHaveBeenCalledWith(PlanSlot, 's2', {
        mealId: 'm1',
        servings: 2,
        away: false,
      });
      expect(reconcileDerived).not.toHaveBeenCalled();
    });
  });

  describe('clearSlots', () => {
    it('vide les repas du plan', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await service.clearSlots('u1');
      expect(manager.update).toHaveBeenCalledWith(
        PlanSlot,
        { planId: 'p1' },
        { mealId: null, away: false },
      );
    });

    it('ne supprime que les items dérivés, jamais les manuels', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await service.clearSlots('u1');
      expect(manager.delete).toHaveBeenCalledWith(ShoppingListItem, {
        planId: 'p1',
        source: 'DERIVED',
      });
    });

    it('réancre startDate sur le dernier jour de courses', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      users.findById.mockResolvedValue({ shoppingDay: 2 }); // mardi
      await service.clearSlots('u1');
      const [, criteria, patch] = manager.update.mock.calls.find(
        ([entity]) => entity === Plan,
      ) as [unknown, unknown, { startDate: string }];
      expect(criteria).toEqual({ id: 'p1' });
      expect(new Date(`${patch.startDate}T00:00:00Z`).getUTCDay()).toBe(2);
    });

    it('écrit les trois mutations dans une seule transaction', async () => {
      plans.findOne.mockResolvedValue(planOf([slot('s1', 0, MealSlot.LUNCH)]));
      await service.clearSlots('u1');
      expect(transaction).toHaveBeenCalledTimes(1);
      expect(manager.update).toHaveBeenCalledTimes(2);
      expect(manager.delete).toHaveBeenCalledTimes(1);
      // Aucune écriture ne contourne le manager transactionnel.
      expect(slots.update).not.toHaveBeenCalled();
      expect(plans.save).not.toHaveBeenCalled();
    });
  });
});
