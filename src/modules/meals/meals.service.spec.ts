import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Unit } from '../../common/unit';
import { reconcilePlans } from '../shopping-list/derived-items';
import { MealStatus } from './entities/meal.entity';
import { MealsService } from './meals.service';

jest.mock('../shopping-list/derived-items', () => ({
  lockPlan: jest.fn(),
  planIdsUsingMeal: jest.fn().mockResolvedValue(['p1']),
  reconcilePlans: jest.fn(),
}));

const ADMIN = { id: 'u1', email: 'admin@prepalist.test', role: 'ADMIN' };

describe('MealsService', () => {
  let service: MealsService;
  let meals: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    remove: jest.Mock;
    update: jest.Mock;
    createQueryBuilder: jest.Mock;
    manager: Record<string, unknown>;
  };
  let mealIngredients: { create: jest.Mock };
  let ingredients: { find: jest.Mock; update: jest.Mock };
  let state: {
    attachFor: jest.Mock;
    patch: jest.Mock;
  };

  // `findOne` passe par un query builder (pour `addSelect` de la description) :
  // ce faux le ramène au mock `meals.findOne`, que les tests paramètrent.
  interface DetailQb {
    params: object;
    addSelect: jest.Mock;
    setLock: jest.Mock;
    leftJoinAndSelect: jest.Mock;
    where: jest.Mock;
    getOne: jest.Mock;
  }
  const detailQb = (): DetailQb => {
    const qb: DetailQb = {
      params: {},
      addSelect: jest.fn(() => qb),
      setLock: jest.fn(() => qb),
      leftJoinAndSelect: jest.fn(() => qb),
      where: jest.fn((conditions: object[]) => {
        [qb.params] = conditions;
        return qb;
      }),
      getOne: jest.fn(() => meals.findOne({ where: qb.params }) as unknown),
    };
    return qb;
  };

  beforeEach(() => {
    meals = {
      create: jest.fn((x: unknown) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'm1', ...x })),
      findOne: jest.fn(),
      remove: jest.fn(() => Promise.resolve({ affected: 1 })),
      update: jest.fn(() => Promise.resolve()),
      createQueryBuilder: jest.fn(detailQb),
      manager: {
        transaction: jest.fn((cb: (m: unknown) => unknown) =>
          Promise.resolve(cb(meals.manager)),
        ),
        createQueryBuilder: () => meals.createQueryBuilder() as unknown,
        find: (_: unknown, x: object) => ingredients.find(x) as unknown,
        save: (_: unknown, x: object) => meals.save(x) as unknown,
        delete: (_: unknown, x: object) => meals.remove(x) as unknown,
      },
    };
    jest.mocked(reconcilePlans).mockClear();
    mealIngredients = { create: jest.fn((x: unknown) => x) };
    ingredients = { find: jest.fn(), update: jest.fn() };
    state = {
      attachFor: jest.fn((_: unknown, meals: unknown) => meals),
      patch: jest.fn(),
    };
    service = new MealsService(
      meals as never,
      mealIngredients as never,
      ingredients as never,
      state as never,
    );
  });

  it('create builds a meal with validated ingredients', async () => {
    ingredients.find.mockResolvedValue([{ id: 'i1' }, { id: 'i2' }]);
    // create relit après save : la réponse doit avoir la forme du GET, avec la
    // relation `ingredient` hydratée.
    meals.findOne.mockResolvedValue({
      id: 'm1',
      name: 'Curry',
      ingredients: [
        { ingredientId: 'i1', ingredient: { name: 'Curry en poudre' } },
      ],
    });
    const meal = await service.create(ADMIN, {
      name: 'Curry',
      ingredients: [
        { ingredientId: 'i1', quantity: 1, unit: Unit.GRAM },
        { ingredientId: 'i2', quantity: 2, unit: Unit.GRAM },
      ],
    });
    expect(meals.save).toHaveBeenCalled();
    expect(meals.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'm1', status: MealStatus.PUBLISHED },
      }),
    );
    expect(meal.ingredients[0].ingredient.name).toBe('Curry en poudre');
  });

  // Création admin : la recette entre au catalogue partagé, elle n'appartient
  // pas au compte qui l'a créée.
  it('create files the meal under the app catalogue', async () => {
    ingredients.find.mockResolvedValue([]);
    meals.findOne.mockResolvedValue({ id: 'm1', ingredients: [] });
    await service.create(ADMIN, { name: 'Curry' });
    expect(meals.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: null, status: 'PUBLISHED' }),
    );
  });

  it('create rejects an unknown ingredient', async () => {
    ingredients.find.mockResolvedValue([{ id: 'i1' }]); // 1 trouvé sur 2 demandés
    await expect(
      service.create(ADMIN, {
        name: 'Curry',
        ingredients: [
          { ingredientId: 'i1', quantity: 1, unit: Unit.GRAM },
          { ingredientId: 'i2', quantity: 2, unit: Unit.GRAM },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('findOne loads the ingredient lines, their ingredient and the description', async () => {
    meals.findOne.mockResolvedValue({ id: 'm1' });
    const qb = detailQb();
    meals.createQueryBuilder.mockReturnValue(qb);
    await service.findOne('u1', 'm1');
    expect(qb.addSelect).toHaveBeenCalledWith('meal.description');
    expect(qb.leftJoinAndSelect).toHaveBeenCalledWith('meal.ingredients', 'mi');
    expect(qb.leftJoinAndSelect).toHaveBeenCalledWith(
      'mi.ingredient',
      'ingredient',
    );
    expect(qb.where).toHaveBeenCalledWith([
      { id: 'm1', status: MealStatus.PUBLISHED },
      { id: 'm1', userId: 'u1' },
    ]);
  });

  it('findOne throws when the meal is missing', async () => {
    meals.findOne.mockResolvedValue(null);
    await expect(service.findOne('u1', 'm1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('findOneFor attaches the caller own state', async () => {
    meals.findOne.mockResolvedValue({ id: 'm1' });
    await service.findOneFor('u1', 'm1');
    expect(state.attachFor).toHaveBeenCalledWith('u1', [{ id: 'm1' }]);
  });

  it('updateState forwards the rating to the caller state', async () => {
    meals.findOne.mockResolvedValue({ id: 'm1' });
    await service.updateState('u1', 'm1', { rating: 5 });
    expect(state.patch).toHaveBeenCalledWith('u1', 'm1', { rating: 5 });
  });

  it('updateState throws when the meal is missing', async () => {
    meals.findOne.mockResolvedValue(null);
    await expect(
      service.updateState('u1', 'm1', { rating: 4 }),
    ).rejects.toThrow(NotFoundException);
    expect(state.patch).not.toHaveBeenCalled();
  });

  it('remove deletes a meal', async () => {
    meals.findOne.mockResolvedValue({ id: 'm1' });
    await service.remove(ADMIN, 'm1');
    expect(meals.remove).toHaveBeenCalled();
    expect(reconcilePlans).toHaveBeenCalledWith(expect.anything(), ['p1']);
  });

  it('update replaces ingredients when the list is provided', async () => {
    meals.findOne.mockResolvedValue({
      id: 'm1',
      name: 'old',
      ingredients: [{ id: 'old' }],
    });
    ingredients.find.mockResolvedValue([{ id: 'i1' }]);
    await service.update(ADMIN, 'm1', {
      name: 'new',
      ingredients: [{ ingredientId: 'i1', quantity: 1, unit: Unit.GRAM }],
    });
    const saved = meals.save.mock.calls[0][0];
    expect(saved.name).toBe('new');
    expect(saved.ingredients).toHaveLength(1);
    expect(reconcilePlans).toHaveBeenCalledWith(expect.anything(), ['p1']);
  });

  it('update leaves ingredients and status out when omitted', async () => {
    meals.findOne.mockResolvedValue({ id: 'm1', status: 'PRIVATE' });
    await service.update(ADMIN, 'm1', { name: 'new' });
    const saved = meals.save.mock.calls[0][0];
    expect(saved.ingredients).toBeUndefined();
    expect(saved).not.toHaveProperty('status');
    expect(saved.name).toBe('new');
    expect(reconcilePlans).not.toHaveBeenCalled();
  });

  it('update rejects a duplicated ingredient', async () => {
    meals.findOne.mockResolvedValue({ id: 'm1', ingredients: [] });
    await expect(
      service.update(ADMIN, 'm1', {
        ingredients: [
          { ingredientId: 'i1', quantity: 1, unit: Unit.GRAM },
          { ingredientId: 'i1', quantity: 2, unit: Unit.GRAM },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('findAll applies one filter per provided query param', async () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    meals.createQueryBuilder.mockReturnValue(qb);
    await service.findAll('u1', {
      page: 1,
      limit: 20,
      skip: 0,
      name: 'x',
      tag: 't',
    } as never);
    expect(qb.andWhere).toHaveBeenCalledTimes(2);
  });
});
