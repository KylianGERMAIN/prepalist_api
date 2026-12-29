import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DeepPartial, FindOptionsRelations, Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/postgres-errors';
import { Meal } from '../meals/entities/meal.entity';
import { MealStateService, MealView } from '../meals/meal-state.service';
import { visibleTo } from '../meals/meal-visibility';
import { lockPlan, reconcileDerived } from '../shopping-list/derived-items';
import {
  ShoppingItemSource,
  ShoppingListItem,
} from '../shopping-list/entities/shopping-list-item.entity';
import { UsersService } from '../users/users.service';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { MealSlot, PlanSlot } from './entities/plan-slot.entity';
import { Plan } from './entities/plan.entity';
import { nextSlotOf } from './next-slot';
import { isTarte, pickMeal } from './meal-picker';
import { isWeekend, lastWeekdayOnOrBefore, today } from './plan-dates';

const LEFTOVER_PROBABILITY = 0.5; // dîner J -> déjeuner J+1
const DEFAULT_DAY_COUNT = 7;
const SLOT_RELATIONS = { slots: { meal: true } } as const;

/** Plan rendu par `ensureForUser` : ses repas sont des vues (note, nombre d'ingrédients). */
export type PlanView = Omit<Plan, 'slots'> & {
  slots: (Omit<PlanSlot, 'meal'> & { meal?: MealView | null })[];
};

@Injectable()
export class PlanService {
  constructor(
    @InjectRepository(Plan) private readonly plans: Repository<Plan>,
    @InjectRepository(PlanSlot)
    private readonly slots: Repository<PlanSlot>,
    @InjectRepository(Meal) private readonly meals: Repository<Meal>,
    private readonly state: MealStateService,
    private readonly users: UsersService,
  ) {}

  private buildSlots(dayCount: number): PlanSlot[] {
    const slots: PlanSlot[] = [];
    for (let dayIndex = 0; dayIndex < dayCount; dayIndex++) {
      for (const slot of [MealSlot.LUNCH, MealSlot.DINNER]) {
        slots.push(
          this.slots.create({ dayIndex, slot, servings: 1, mealId: null }),
        );
      }
    }
    return slots;
  }

  /** Un seul plan par compte : aucune date n'entre dans sa recherche. */
  async ensureForUser(userId: string): Promise<PlanView> {
    const plan = await this.ensure(userId, SLOT_RELATIONS);
    // Note du compte et nombre d'ingrédients ne viennent pas de la relation :
    // sans cette passe les créneaux les rendraient à leurs valeurs par défaut.
    const filled = plan.slots.filter(
      (slot): slot is PlanSlot & { meal: Meal } => Boolean(slot.meal),
    );
    const attached = await this.state.attachFor(
      userId,
      filled.map((slot) => slot.meal),
    );
    filled.forEach((slot, index) => (slot.meal = attached[index]));
    return plan as PlanView;
  }

  private async ensure(
    userId: string,
    relations: FindOptionsRelations<Plan>,
  ): Promise<Plan> {
    const existing = await this.plans.findOne({ where: { userId }, relations });
    if (existing) {
      return existing;
    }

    const plan = this.plans.create({
      userId,
      startDate: await this.anchorFor(userId),
      dayCount: DEFAULT_DAY_COUNT,
      slots: this.buildSlots(DEFAULT_DAY_COUNT),
    });

    try {
      return await this.plans.save(plan);
    } catch (err) {
      // Course au premier accès : deux requêtes passent le findOne avant l'insert,
      // l'unicité (user_id) fait échouer la seconde.
      if (isUniqueViolation(err)) {
        const winner = await this.plans.findOne({
          where: { userId },
          relations,
        });
        if (winner) {
          return winner;
        }
        // Conflit mais plus rien à relire : le compte a disparu entre les deux (CASCADE).
        throw new ConflictException('Plan indisponible, réessaie');
      }
      throw err;
    }
  }

  private async anchorFor(userId: string): Promise<string> {
    const { shoppingDay } = await this.users.findById(userId);
    return lastWeekdayOnOrBefore(today(), shoppingDay);
  }

  /**
   * Ne remplit que les créneaux vides : une assignation manuelle n'est jamais
   * écrasée. Pose une tarte si le plan n'en a pas, et une seule.
   */
  async generate(userId: string): Promise<Plan> {
    const plan = await this.ensureForUser(userId);
    const candidates = await this.candidatesFor(userId);

    const ordered = [...plan.slots].sort(this.compareSlots);
    const empty = ordered.filter((slot) => !slot.away && !slot.mealId);
    const toFill = new Set(empty);
    const needsTarte =
      candidates.some(isTarte) &&
      !ordered.some((slot) => slot.meal && isTarte(slot.meal));
    const tarteSlot = needsTarte
      ? empty[Math.floor(Math.random() * empty.length)]
      : undefined;

    const placed = countMeals(ordered);
    const dinnerByDay = new Map<number, string>();

    for (const slot of ordered) {
      if (toFill.has(slot)) {
        const prevDinner = dinnerByDay.get(slot.dayIndex - 1);
        const useLeftover =
          slot !== tarteSlot &&
          slot.slot === MealSlot.LUNCH &&
          prevDinner !== undefined &&
          Math.random() < LEFTOVER_PROBABILITY;

        const chosen = useLeftover
          ? prevDinner
          : pickMeal(candidates, {
              ...dayContext(plan, slot),
              placed,
              tarte: slot === tarteSlot ? 'only' : 'none',
            });
        slot.mealId = chosen;
        placed.set(chosen, (placed.get(chosen) ?? 0) + 1);
      }
      if (slot.mealId && slot.slot === MealSlot.DINNER) {
        dinnerByDay.set(slot.dayIndex, slot.mealId);
      }
    }

    // La seule colonne FK, sans la relation `meal` : chargée, elle écraserait au
    // save le mealId qu'on vient de poser.
    if (empty.length > 0) {
      await this.plans.manager.transaction(async (manager) => {
        await lockPlan(manager, plan.id);
        await manager.save(
          PlanSlot,
          empty.map((s) => ({
            id: s.id,
            mealId: s.mealId,
          })) as DeepPartial<PlanSlot>[],
        );
        await reconcileDerived(manager, plan.id);
      });
    }
    return this.ensureForUser(userId);
  }

  /** Tire un autre repas pour ce créneau, selon les règles de `generate`. */
  async suggest(userId: string, slotId: string): Promise<Plan> {
    const plan = await this.ensureForUser(userId);
    const slot = plan.slots.find((s) => s.id === slotId);
    if (!slot) {
      throw new NotFoundException('Créneau introuvable');
    }
    const others = plan.slots.filter((s) => s.id !== slotId);
    const mealId = pickMeal(await this.candidatesFor(userId), {
      ...dayContext(plan, slot),
      placed: countMeals(others),
      tarte: others.some((s) => s.meal && isTarte(s.meal)) ? 'none' : undefined,
      excludedId: slot.mealId,
    });
    return this.updateSlot(userId, slotId, { mealId });
  }

  async updateSlot(
    userId: string,
    slotId: string,
    dto: UpdateSlotDto,
  ): Promise<Plan> {
    const plan = await this.ensureForUser(userId);
    const slot = plan.slots.find((s) => s.id === slotId);
    if (!slot) {
      throw new NotFoundException('Créneau introuvable');
    }

    if (dto.away && dto.mealId) {
      throw new BadRequestException(
        'Un créneau « dehors » ne porte pas de repas',
      );
    }

    const patch: DeepPartial<PlanSlot> = {};
    if (dto.away !== undefined) {
      patch.away = dto.away;
      if (dto.away) {
        patch.mealId = null;
      }
    }
    if (dto.mealId !== undefined && !dto.away) {
      if (dto.mealId !== null) {
        const meal = await this.meals.findOne({
          where: visibleTo(userId, { id: dto.mealId }),
        });
        if (!meal) {
          throw new BadRequestException('Repas introuvable');
        }
      }
      patch.mealId = dto.mealId;
      // Vider un créneau le remet à « non décidé », « dehors » compris.
      patch.away = false;
    }
    if (dto.servings !== undefined) {
      patch.servings = dto.servings;
    }
    if (Object.keys(patch).length === 0 && !dto.alsoNext) {
      return plan;
    }

    let nextId: string | undefined;
    if (dto.alsoNext) {
      const position = nextSlotOf(slot, plan.dayCount);
      nextId = plan.slots.find(
        (s) => s.dayIndex === position?.dayIndex && s.slot === position?.slot,
      )?.id;
      if (!nextId) {
        throw new BadRequestException(
          'Aucun créneau après le dernier dîner du plan',
        );
      }
    }

    await this.plans.manager.transaction(async (manager) => {
      await lockPlan(manager, plan.id);
      if (Object.keys(patch).length > 0) {
        // update() écrit les colonnes directement (évite le conflit FK/relation).
        await manager.update(PlanSlot, slotId, patch);
      }
      if (nextId) {
        // Relu sous le verrou : lu avant, il pourrait recopier un repas déjà remplacé.
        const { mealId, servings, away } = await manager.findOneByOrFail(
          PlanSlot,
          { id: slotId },
        );
        if (!mealId && !away) {
          throw new BadRequestException(
            'Rien à reporter : le créneau est vide',
          );
        }
        await manager.update(
          PlanSlot,
          nextId,
          away ? { away, mealId: null } : { mealId, servings, away: false },
        );
      }
      await reconcileDerived(manager, plan.id);
    });
    return this.ensureForUser(userId);
  }

  /** Échange repas, portions et état « dehors » des deux créneaux ; cible vide = déplacement. */
  async moveSlot(
    userId: string,
    slotId: string,
    targetSlotId: string,
  ): Promise<PlanView> {
    const plan = await this.ensureForUser(userId);
    const ids = new Set(plan.slots.map((s) => s.id));
    if (!ids.has(slotId) || !ids.has(targetSlotId)) {
      throw new NotFoundException('Créneau introuvable');
    }
    if (slotId === targetSlotId) {
      return plan;
    }

    await this.plans.manager.transaction(async (manager) => {
      // Toute écriture sur les créneaux d'un plan prend d'abord ce verrou (y compris
      // la suppression d'un repas planifié) : deux échanges croisés s'exécutent
      // l'un après l'autre, sans deadlock.
      await lockPlan(manager, plan.id);
      const [source, target] = await Promise.all(
        [slotId, targetSlotId].map((id) =>
          manager.findOneByOrFail(PlanSlot, { id }),
        ),
      );
      const contentOf = ({ mealId, servings, away }: PlanSlot) => ({
        mealId,
        servings,
        away,
      });
      await manager.update(PlanSlot, source.id, contentOf(target));
      await manager.update(PlanSlot, target.id, contentOf(source));
      // Pas de réconciliation : les mêmes repas avec les mêmes portions, la liste
      // de courses ne change pas.
    });
    return this.ensureForUser(userId);
  }

  /**
   * Vide les créneaux et les items DERIVED ; les MANUAL survivent.
   * Seul geste qui déplace `startDate` — aucun autre appel ne réancre le plan.
   */
  async clearSlots(userId: string): Promise<Plan> {
    const plan = await this.ensureForUser(userId);
    const startDate = await this.anchorFor(userId);

    // Atomique : des créneaux vidés avec des dérivés survivants afficheraient les
    // ingrédients d'un plan disparu.
    await this.plans.manager.transaction(async (manager) => {
      await lockPlan(manager, plan.id);
      await manager.update(
        PlanSlot,
        { planId: plan.id },
        { mealId: null, away: false },
      );
      await manager.delete(ShoppingListItem, {
        planId: plan.id,
        source: ShoppingItemSource.DERIVED,
      });
      await manager.update(Plan, { id: plan.id }, { startDate });
    });

    return this.ensureForUser(userId);
  }

  private compareSlots = (a: PlanSlot, b: PlanSlot): number => {
    if (a.dayIndex !== b.dayIndex) {
      return a.dayIndex - b.dayIndex;
    }
    return a.slot === b.slot ? 0 : a.slot === MealSlot.LUNCH ? -1 : 1;
  };

  private async candidatesFor(userId: string): Promise<MealView[]> {
    const meals = await this.meals.find({ where: visibleTo(userId) });
    if (meals.length === 0) {
      throw new BadRequestException('Aucune recette à proposer');
    }
    return this.state.attachFor(userId, meals);
  }
}

function countMeals(slots: { mealId: string | null }[]): Map<string, number> {
  const placed = new Map<string, number>();
  for (const { mealId } of slots) {
    if (mealId) placed.set(mealId, (placed.get(mealId) ?? 0) + 1);
  }
  return placed;
}

/** Mois courant et non celui du créneau : `startDate` reste figée tant que le plan n'est pas vidé. */
function dayContext(plan: { startDate: string }, slot: { dayIndex: number }) {
  return {
    month: Number(today().slice(5, 7)),
    weekend: isWeekend(plan.startDate, slot.dayIndex),
  };
}
