import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  FindOptionsWhere,
  In,
  IsNull,
  Not,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { PaginatedDto } from '../../common/dto/paginated.dto';
import { Ingredient } from '../ingredients/entities/ingredient.entity';
import { usableBy } from '../ingredients/ingredient-visibility';
import { UserRole } from '../users/entities/user.entity';
import { CreateMealDto } from './dto/create-meal.dto';
import { MealIngredientDto } from './dto/meal-ingredient.dto';
import { MealQueryDto } from './dto/meal-query.dto';
import { RejectMealDto } from './dto/reject-meal.dto';
import { TagCountDto } from './dto/tag-count.dto';
import { UpdateMealStateDto } from './dto/update-meal-state.dto';
import { UpdateMealDto } from './dto/update-meal.dto';
import {
  lockPlan,
  planIdsUsingMeal,
  reconcilePlans,
} from '../shopping-list/derived-items';
import { MealIngredient } from './entities/meal-ingredient.entity';
import { Meal, MealStatus } from './entities/meal.entity';
import { MealStateService, MealView } from './meal-state.service';
import { visibleTo } from './meal-visibility';
import { similarNames } from './similar-names';

const MAX_OWN_MEALS = 200;
const MAX_PENDING_MEALS = 5;
const QUEUE_LENGTH = 50;

const isAdmin = (user: AuthUser): boolean => user.role === UserRole.ADMIN;

@Injectable()
export class MealsService {
  constructor(
    @InjectRepository(Meal) private readonly meals: Repository<Meal>,
    @InjectRepository(MealIngredient)
    private readonly mealIngredients: Repository<MealIngredient>,
    @InjectRepository(Ingredient)
    private readonly ingredients: Repository<Ingredient>,
    private readonly state: MealStateService,
  ) {}

  /** Au catalogue pour l'admin, sauf `isPrivate` ; toujours privée pour un autre compte. */
  async create(user: AuthUser, dto: CreateMealDto): Promise<MealView> {
    const isPrivate = dto.isPrivate ?? !isAdmin(user);
    if (!isPrivate && !isAdmin(user)) {
      throw new ForbiddenException('Seul un admin publie au catalogue');
    }
    if (isPrivate) await this.assertRoomFor(user);
    const meal = this.meals.create({
      name: dto.name,
      userId: isPrivate ? user.id : null,
      status: isPrivate ? MealStatus.PRIVATE : MealStatus.PUBLISHED,
      tags: dto.tags ?? [],
      description: dto.description ?? null,
      ingredients: await this.buildIngredients(
        dto.ingredients ?? [],
        isPrivate ? user.id : null,
      ),
    });
    const saved = await this.meals.save(meal);
    await this.adoptDefaultUnits(user, dto.ingredients ?? []);
    // Relit : les lignes de buildIngredients n'ont pas leur relation `ingredient`
    // hydratée, la réponse omettrait le nom de l'ingrédient.
    return this.findOneFor(user.id, saved.id);
  }

  /** Copie privée d'une recette visible : la modifier ne touche pas l'original. */
  async copy(user: AuthUser, id: string): Promise<MealView> {
    const { name, tags, description, ingredients } = await this.findOne(
      user.id,
      id,
    );
    return this.create(user, {
      name,
      tags,
      description,
      ingredients,
      isPrivate: true,
    });
  }

  private async assertRoomFor(user: AuthUser): Promise<void> {
    if (isAdmin(user)) return;
    const count = await this.meals.countBy({ userId: user.id });
    if (count >= MAX_OWN_MEALS) {
      throw new ConflictException(
        `Tu as atteint la limite de ${MAX_OWN_MEALS} recettes`,
      );
    }
  }

  /** Sans les `ingredients` : la liste n'expose qu'un résumé (MealSummaryDto). */
  async findAll(
    userId: string,
    query: MealQueryDto,
  ): Promise<PaginatedDto<MealView>> {
    const qb = this.meals.createQueryBuilder('meal').where(visibleTo(userId));

    if (query.mine) {
      qb.andWhere('(meal.user_id = :userId OR meal.submitted_by = :userId)', {
        userId,
      });
    }
    if (query.name) {
      qb.andWhere('meal.name ILIKE :name', { name: `%${query.name}%` });
    }
    if (query.tag) {
      qb.andWhere(':tag = ANY(meal.tags)', { tag: query.tag });
    }
    if (query.incomplete) {
      qb.andWhere(
        'NOT EXISTS (SELECT 1 FROM meal_ingredients mi WHERE mi.meal_id = meal.id)',
      );
    }

    const [items, total] = await qb
      .orderBy('meal.created_at', 'DESC')
      // Un import en lot donne la même date à toutes ses recettes : sans départage,
      // une recette peut sortir sur deux pages et une autre sur aucune.
      .addOrderBy('meal.id')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return new PaginatedDto(
      await this.state.attachFor(userId, items),
      total,
      query.page,
      query.limit,
    );
  }

  async tags(userId: string): Promise<TagCountDto[]> {
    const rows = await this.meals
      .createQueryBuilder('meal')
      .select('unnest(meal.tags)', 'name')
      .addSelect('count(*)::int', 'count')
      .where(visibleTo(userId))
      // Par position : `GROUP BY name` viserait la colonne `meals.name`.
      .groupBy('1')
      .getRawMany<TagCountDto>();
    // Ex aequo triés en JS : l'ordre SQL dépendrait de la collation de la base.
    return rows.sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'),
    );
  }

  findOne(userId: string, id: string): Promise<Meal> {
    return this.load(visibleTo(userId, { id }));
  }

  private async load(
    where: FindOptionsWhere<Meal>[],
    manager?: EntityManager,
  ): Promise<Meal> {
    const meal = await this.detailed(manager).where(where).getOne();
    if (!meal) {
      throw new NotFoundException('Repas introuvable');
    }
    return meal;
  }

  private detailed(manager = this.meals.manager): SelectQueryBuilder<Meal> {
    return manager
      .createQueryBuilder(Meal, 'meal')
      .addSelect('meal.description')
      .leftJoinAndSelect('meal.ingredients', 'mi')
      .leftJoinAndSelect('mi.ingredient', 'ingredient');
  }

  async findOneFor(userId: string, id: string): Promise<MealView> {
    const meal = await this.findOne(userId, id);
    return (await this.state.attachFor(userId, [meal]))[0];
  }

  /**
   * Verrouille la recette jusqu'à la fin de la transaction : modifier, proposer
   * et valider ne se croisent pas. `no key` laisse passer la pose sur un
   * créneau, dont la clé étrangère verrouille aussi la recette.
   */
  private async lock(
    manager: EntityManager,
    where: FindOptionsWhere<Meal>[],
  ): Promise<Meal> {
    const meal = await manager
      .createQueryBuilder(Meal, 'meal')
      .setLock('for_no_key_update')
      .where(where)
      .getOne();
    if (!meal) {
      throw new NotFoundException('Repas introuvable');
    }
    return meal;
  }

  /** L'auteur sur ses recettes, l'admin sur le catalogue et sur une recette en attente. */
  private async lockEditable(
    manager: EntityManager,
    user: AuthUser,
    id: string,
  ): Promise<Meal> {
    const meal = await this.lock(manager, [
      ...visibleTo(user.id, { id }),
      ...(isAdmin(user) ? [{ id, status: MealStatus.PENDING }] : []),
    ]);
    if (isAdmin(user)) return meal;
    if (meal.userId !== user.id) {
      throw new ForbiddenException('Seul un admin modifie le catalogue');
    }
    if (meal.status === MealStatus.PENDING) {
      throw new ConflictException(
        'Recette en attente : retire ta proposition pour la modifier',
      );
    }
    return meal;
  }

  /** `dto.ingredients` remplace la liste entière, il ne la complète pas. */
  async update(
    user: AuthUser,
    id: string,
    dto: UpdateMealDto,
  ): Promise<MealView> {
    // `null` vaut « absent » : TypeORM y lirait une liste vide.
    const items = dto.ingredients ?? undefined;
    await this.meals.manager.transaction(async (manager) => {
      const meal = await this.lockEditable(manager, user, id);
      if (meal.status === MealStatus.PENDING) {
        this.assertSameSubmission(meal, dto.submittedAt);
      }
      const { userId } = meal;
      // Seulement les champs reçus : une recette entière réécrirait son statut.
      await manager.save(Meal, {
        id,
        name: dto.name,
        tags: dto.tags,
        description: dto.description,
        ingredients:
          items && (await this.buildIngredients(items, userId, manager)),
      });
      if (items) {
        await reconcilePlans(manager, await planIdsUsingMeal(manager, id));
      }
    });
    await this.adoptDefaultUnits(user, items ?? []);
    // Relu sans filtre de visibilité : l'admin peut corriger une recette en
    // attente, qu'il ne voit pas dans ses propres repas.
    return (
      await this.state.attachFor(user.id, [await this.load([{ id }])])
    )[0];
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    const { userId } = await this.findOne(user.id, id);
    if (userId !== user.id && !isAdmin(user)) {
      throw new ForbiddenException('Seul un admin modifie le catalogue');
    }
    await this.meals.manager.transaction(async (manager) => {
      // Lus avant : la suppression passe `meal_id` à NULL sur les créneaux. Plans
      // verrouillés avant ce SET NULL, dans l'ordre de toute autre écriture sur
      // leurs créneaux : l'ordre inverse peut finir en deadlock.
      const planIds = await planIdsUsingMeal(manager, id);
      for (const planId of planIds) {
        await lockPlan(manager, planId);
      }
      // Propriétaire dans le critère : acceptée entre-temps, la recette n'est plus à lui.
      const { affected } = await manager.delete(Meal, {
        id,
        userId: userId ?? IsNull(),
      });
      if (!affected) {
        throw new ConflictException(
          'La recette vient de changer, recharge la page',
        );
      }
      await reconcilePlans(manager, planIds);
    });
  }

  /** Propose sa recette au catalogue ; figée jusqu'à la réponse ou au retrait. */
  async submit(user: AuthUser, id: string): Promise<MealView> {
    await this.meals.manager.transaction(async (manager) => {
      const { status } = await this.lock(manager, [{ id, userId: user.id }]);
      if (status !== MealStatus.PRIVATE) {
        throw new ConflictException('Recette déjà proposée');
      }
      const meal = await this.load([{ id }], manager);
      const missing = [
        !meal.description && 'une préparation',
        meal.ingredients.length === 0 && 'au moins un ingrédient',
      ].filter(Boolean);
      if (missing.length > 0) {
        throw new BadRequestException(
          `Ajoute ${missing.join(' et ')} avant de proposer la recette`,
        );
      }
      // Deux propositions simultanées compteraient chacune sans voir l'autre.
      await manager.query(
        'SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE',
        [user.id],
      );
      const pending = await manager.countBy(Meal, {
        userId: user.id,
        status: MealStatus.PENDING,
      });
      if (pending >= MAX_PENDING_MEALS) {
        throw new ConflictException(
          `Tu as déjà ${MAX_PENDING_MEALS} recettes en attente`,
        );
      }
      await manager.update(Meal, id, {
        status: MealStatus.PENDING,
        submittedAt: new Date(),
        reviewNote: null,
      });
    });
    return this.findOneFor(user.id, id);
  }

  async withdraw(user: AuthUser, id: string): Promise<MealView> {
    await this.meals.manager.transaction(async (manager) => {
      await this.lockPending(manager, { id, userId: user.id });
      await manager.update(Meal, id, {
        status: MealStatus.PRIVATE,
        submittedAt: null,
      });
    });
    return this.findOneFor(user.id, id);
  }

  async countPending(): Promise<{ count: number }> {
    return {
      count: await this.meals.countBy({ status: MealStatus.PENDING }),
    };
  }

  /** File de l'admin, la plus ancienne en tête. */
  async pending(
    user: AuthUser,
  ): Promise<(MealView & { similar: { id: string; name: string }[] })[]> {
    const [meals, catalog] = await Promise.all([
      this.detailed()
        .where({ status: MealStatus.PENDING })
        .orderBy('meal.submittedAt', 'ASC')
        .addOrderBy('meal.id')
        .take(QUEUE_LENGTH)
        .getMany(),
      this.meals.find({
        select: { id: true, name: true },
        where: { status: MealStatus.PUBLISHED },
      }),
    ]);
    const views = await this.state.attachFor(user.id, meals);
    return views.map((meal) => ({
      ...meal,
      similar: similarNames(meal.name, catalog),
    }));
  }

  /** La recette passe au catalogue et n'appartient plus à son auteur. */
  async approve(
    user: AuthUser,
    id: string,
    submittedAt: string,
  ): Promise<MealView> {
    await this.meals.manager.transaction(async (manager) => {
      const { userId } = await this.lockReviewed(manager, id, submittedAt);
      const personal = await manager.find(MealIngredient, {
        where: { mealId: id, ingredient: { userId: Not(IsNull()) } },
        relations: { ingredient: true },
      });
      if (personal.length > 0) {
        const names = personal.map((mi) => mi.ingredient.name).join(', ');
        throw new ConflictException(
          `Ingrédients à accepter ou remplacer d'abord : ${names}`,
        );
      }
      await manager.update(Meal, id, {
        status: MealStatus.PUBLISHED,
        userId: null,
        submittedBy: userId,
        submittedAt: null,
      });
    });
    return this.findOneFor(user.id, id);
  }

  async reject(
    id: string,
    { note, submittedAt }: RejectMealDto,
  ): Promise<void> {
    await this.meals.manager.transaction(async (manager) => {
      await this.lockReviewed(manager, id, submittedAt);
      await manager.update(Meal, id, {
        status: MealStatus.PRIVATE,
        submittedAt: null,
        reviewNote: note,
      });
    });
  }

  /** `submittedAt` lu par l'admin : l'auteur a pu retirer, modifier et reproposer depuis. */
  private async lockReviewed(
    manager: EntityManager,
    id: string,
    submittedAt: string,
  ): Promise<Meal> {
    const meal = await this.lockPending(manager, { id });
    this.assertSameSubmission(meal, submittedAt);
    return meal;
  }

  private assertSameSubmission(meal: Meal, submittedAt = ''): void {
    if (meal.submittedAt?.getTime() !== Date.parse(submittedAt)) {
      throw new ConflictException(
        'La recette a changé depuis ta lecture, recharge la page',
      );
    }
  }

  private async lockPending(
    manager: EntityManager,
    where: FindOptionsWhere<Meal>,
  ): Promise<Meal> {
    const meal = await this.lock(manager, [where]);
    if (meal.status !== MealStatus.PENDING) {
      throw new ConflictException("Cette recette n'est plus en attente");
    }
    return meal;
  }

  async updateState(
    userId: string,
    id: string,
    dto: UpdateMealStateDto,
  ): Promise<MealView> {
    await this.findOne(userId, id); // 404 si absent ou invisible
    await this.state.patch(userId, id, dto);
    return this.findOneFor(userId, id);
  }

  // Donne une unité à un ingrédient créé sans : le front le crée avant que la ligne
  // ait la sienne. Le catalogue est commun : hors admin, seulement les siens.
  private async adoptDefaultUnits(
    user: AuthUser,
    items: MealIngredientDto[],
  ): Promise<void> {
    for (const item of items) {
      await this.ingredients.update(
        {
          id: item.ingredientId,
          defaultUnit: IsNull(),
          ...(isAdmin(user) ? {} : { userId: user.id }),
        },
        { defaultUnit: item.unit },
      );
    }
  }

  /** `ownerId` = auteur de la recette, `null` pour le catalogue : une recette commune n'utilise que des ingrédients communs. */
  private async buildIngredients(
    items: MealIngredientDto[],
    ownerId: string | null,
    manager = this.meals.manager,
  ): Promise<MealIngredient[]> {
    if (items.length === 0) {
      return [];
    }
    const ids = items.map((i) => i.ingredientId);
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) {
      throw new BadRequestException(
        'Un même ingrédient est présent en double dans le repas',
      );
    }
    const found = await manager.find(Ingredient, {
      where: usableBy(ownerId, { id: In(uniqueIds) }),
    });
    if (found.length !== uniqueIds.length) {
      throw new BadRequestException(
        'Un ou plusieurs ingrédients sont introuvables',
      );
    }
    return items.map((i) =>
      this.mealIngredients.create({
        ingredientId: i.ingredientId,
        quantity: i.quantity,
        unit: i.unit,
      }),
    );
  }
}
