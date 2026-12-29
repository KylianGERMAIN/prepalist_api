import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { PaginatedDto } from '../../common/dto/paginated.dto';
import { Ingredient } from '../ingredients/entities/ingredient.entity';
import { CreateMealDto } from './dto/create-meal.dto';
import { MealIngredientDto } from './dto/meal-ingredient.dto';
import { MealQueryDto } from './dto/meal-query.dto';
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

  /** Création réservée à l'admin : la recette entre au catalogue de l'application. */
  async create(userId: string, dto: CreateMealDto): Promise<MealView> {
    const meal = this.meals.create({
      name: dto.name,
      userId: null,
      status: MealStatus.PUBLISHED,
      tags: dto.tags ?? [],
      description: dto.description ?? null,
      ingredients: await this.buildIngredients(dto.ingredients ?? []),
    });
    const saved = await this.meals.save(meal);
    await this.adoptDefaultUnits(dto.ingredients ?? []);
    // Relit : les lignes de buildIngredients n'ont pas leur relation `ingredient`
    // hydratée, la réponse omettrait le nom de l'ingrédient.
    return this.findOneFor(userId, saved.id);
  }

  /** Sans les `ingredients` : la liste n'expose qu'un résumé (MealSummaryDto). */
  async findAll(
    userId: string,
    query: MealQueryDto,
  ): Promise<PaginatedDto<MealView>> {
    const qb = this.meals.createQueryBuilder('meal').where(visibleTo(userId));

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

  async findOne(userId: string, id: string): Promise<Meal> {
    // `ingredients` chargés : `update` les remplace en bloc, et sans la
    // collection en mémoire `orphanedRowAction` n'a aucun orphelin à supprimer.
    const meal = await this.meals
      .createQueryBuilder('meal')
      .addSelect('meal.description')
      .leftJoinAndSelect('meal.ingredients', 'mi')
      .leftJoinAndSelect('mi.ingredient', 'ingredient')
      .where(visibleTo(userId, { id }))
      .getOne();
    if (!meal) {
      throw new NotFoundException('Repas introuvable');
    }
    return meal;
  }

  async findOneFor(userId: string, id: string): Promise<MealView> {
    const meal = await this.findOne(userId, id);
    return (await this.state.attachFor(userId, [meal]))[0];
  }

  /** `dto.ingredients` remplace la liste entière, il ne la complète pas. */
  async update(
    userId: string,
    id: string,
    dto: UpdateMealDto,
  ): Promise<MealView> {
    const meal = await this.findOne(userId, id);

    if (dto.name !== undefined) meal.name = dto.name;
    if (dto.tags !== undefined) meal.tags = dto.tags;
    if (dto.description !== undefined) meal.description = dto.description;
    if (dto.ingredients !== undefined) {
      meal.ingredients = await this.buildIngredients(dto.ingredients);
    }

    await this.meals.manager.transaction(async (manager) => {
      await manager.save(meal);
      if (dto.ingredients !== undefined) {
        await reconcilePlans(manager, await planIdsUsingMeal(manager, id));
      }
    });
    await this.adoptDefaultUnits(dto.ingredients ?? []);
    // Même raison que dans `create` : la réponse doit avoir la forme du GET.
    return this.findOneFor(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    const meal = await this.findOne(userId, id);
    await this.meals.manager.transaction(async (manager) => {
      // Lus avant : la suppression passe `meal_id` à NULL sur les créneaux. Plans
      // verrouillés avant ce SET NULL, dans l'ordre de toute autre écriture sur
      // leurs créneaux : l'ordre inverse peut finir en deadlock.
      const planIds = await planIdsUsingMeal(manager, id);
      for (const planId of planIds) {
        await lockPlan(manager, planId);
      }
      await manager.remove(meal);
      await reconcilePlans(manager, planIds);
    });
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

  // Seul chemin qui donne une unité à un ingrédient créé sans : le front le crée
  // avant que la ligne ait la sienne, et aucune route ne la fixe après coup.
  private async adoptDefaultUnits(items: MealIngredientDto[]): Promise<void> {
    for (const item of items) {
      await this.ingredients.update(
        { id: item.ingredientId, defaultUnit: IsNull() },
        { defaultUnit: item.unit },
      );
    }
  }

  private async buildIngredients(
    items: MealIngredientDto[],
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
    const found = await this.ingredients.find({ where: { id: In(uniqueIds) } });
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
