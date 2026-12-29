import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, ILike, IsNull, Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { isUniqueViolation } from '../../common/postgres-errors';
import { lockPlan, reconcileDerived } from '../shopping-list/derived-items';
import { UserRole } from '../users/entities/user.entity';
import { ApproveIngredientDto } from './dto/approve-ingredient.dto';
import { CreateIngredientDto } from './dto/create-ingredient.dto';
import { UpdateIngredientDto } from './dto/update-ingredient.dto';
import { Ingredient } from './entities/ingredient.entity';
import { usableBy } from './ingredient-visibility';

const MAX_OWN_INGREDIENTS = 500;

@Injectable()
export class IngredientsService {
  constructor(
    @InjectRepository(Ingredient)
    private readonly ingredients: Repository<Ingredient>,
  ) {}

  search(userId: string, term?: string): Promise<Ingredient[]> {
    return this.ingredients.find({
      where: usableBy(userId, term ? { name: ILike(`%${term}%`) } : {}),
      order: { name: 'ASC' },
      take: 50,
    });
  }

  /**
   * Au catalogue pour un admin, personnel sinon. Un nom déjà pris rend 409 à
   * l'admin ; un autre compte reçoit l'ingrédient existant, prêt à servir.
   */
  async create(user: AuthUser, dto: CreateIngredientDto): Promise<Ingredient> {
    const name = dto.name.trim();
    const userId = user.role === UserRole.ADMIN ? null : user.id;
    const existing = await this.findByName(userId, name);
    if (existing) return this.alreadyThere(userId, existing);

    if (
      userId &&
      (await this.ingredients.countBy({ userId })) >= MAX_OWN_INGREDIENTS
    ) {
      throw new ConflictException(
        `Tu as atteint la limite de ${MAX_OWN_INGREDIENTS} ingrédients`,
      );
    }
    try {
      return await this.ingredients.save(
        this.ingredients.create({
          name,
          userId,
          defaultUnit: dto.defaultUnit ?? null,
          aisle: dto.aisle ?? null,
        }),
      );
    } catch (err) {
      // Course : deux créations concurrentes passent le pré-check ci-dessus.
      const winner =
        isUniqueViolation(err) && (await this.findByName(userId, name));
      if (winner) return this.alreadyThere(userId, winner);
      throw err;
    }
  }

  // Égalité exacte insensible à la casse, pas un LIKE : même sémantique que les
  // index uniques sur LOWER(name). Le catalogue d'abord.
  private findByName(
    userId: string | null,
    name: string,
  ): Promise<Ingredient | null> {
    return this.ingredients
      .createQueryBuilder('ingredient')
      .where(usableBy(userId))
      .andWhere('LOWER(ingredient.name) = LOWER(:name)', { name })
      .orderBy('ingredient.user_id', 'ASC', 'NULLS FIRST')
      .getOne();
  }

  private alreadyThere(
    userId: string | null,
    existing: Ingredient,
  ): Ingredient {
    if (userId) return existing;
    throw new ConflictException('Un ingrédient porte déjà ce nom');
  }

  async update(id: string, dto: UpdateIngredientDto): Promise<Ingredient> {
    const ingredient = await this.ingredients.findOne({
      where: { id, userId: IsNull() },
    });
    if (!ingredient) {
      throw new NotFoundException('Ingrédient introuvable');
    }
    if (dto.aisle !== undefined) ingredient.aisle = dto.aisle;
    if (dto.defaultUnit !== undefined) ingredient.defaultUnit = dto.defaultUnit;
    return this.ingredients.save(ingredient);
  }

  /** Fait entrer au catalogue un ingrédient personnel soumis avec une recette. */
  async approve(id: string, dto: ApproveIngredientDto): Promise<Ingredient> {
    const ingredient = await this.findSubmitted(this.ingredients.manager, id);
    ingredient.name = dto.name?.trim() || ingredient.name;
    ingredient.aisle = dto.aisle;
    ingredient.userId = null;
    try {
      return await this.ingredients.save(ingredient);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException(
          'Le catalogue a déjà cet ingrédient : remplace-le par celui-là',
        );
      }
      throw err;
    }
  }

  /**
   * Fusionne un ingrédient personnel soumis dans un ingrédient du catalogue, puis
   * le supprime. Il reste dans une recette privée qui a déjà la cible en une autre
   * unité : l'admin ne peut ni la voir ni la corriger.
   */
  async replace(id: string, targetId: string): Promise<Ingredient> {
    return this.ingredients.manager.transaction(async (manager) => {
      const source = await this.findSubmitted(manager, id);
      const target = await manager.findOne(Ingredient, {
        where: { id: targetId, userId: IsNull() },
      });
      if (!target) {
        throw new BadRequestException('Ingrédient du catalogue introuvable');
      }

      // Recettes puis plans, chacun trié : l'ordre de `MealsService.update`, sinon
      // les deux peuvent finir en deadlock.
      await manager.query(
        `SELECT id FROM meals
         WHERE id IN (SELECT meal_id FROM meal_ingredients WHERE ingredient_id = $1)
         ORDER BY id FOR NO KEY UPDATE`,
        [id],
      );
      const plans = (await manager.query(
        `SELECT DISTINCT s.plan_id AS id FROM plan_slots s
         JOIN meal_ingredients mi ON mi.meal_id = s.meal_id
         WHERE mi.ingredient_id = $1 ORDER BY s.plan_id`,
        [id],
      )) as { id: string }[];
      for (const plan of plans) {
        await lockPlan(manager, plan.id);
      }

      // Une recette qui a déjà la cible : même unité, on additionne ; sinon la
      // recette aurait deux fois le même ingrédient et ne s'enregistrerait plus.
      await manager.query(
        `UPDATE meal_ingredients keep SET quantity = keep.quantity + gone.quantity
         FROM meal_ingredients gone
         WHERE gone.ingredient_id = $1 AND keep.ingredient_id = $2
           AND keep.meal_id = gone.meal_id AND keep.unit = gone.unit`,
        [id, targetId],
      );
      await manager.query(
        `DELETE FROM meal_ingredients gone USING meal_ingredients keep
         WHERE gone.ingredient_id = $1 AND keep.ingredient_id = $2
           AND keep.meal_id = gone.meal_id AND keep.unit = gone.unit`,
        [id, targetId],
      );
      const [{ clash }] = (await manager.query(
        `SELECT EXISTS (SELECT 1 FROM meal_ingredients a JOIN meal_ingredients b USING (meal_id)
         JOIN meals m ON m.id = a.meal_id
         WHERE a.ingredient_id = $1 AND b.ingredient_id = $2 AND m.status = 'PENDING') AS clash`,
        [id, targetId],
      )) as { clash: boolean }[];
      if (clash) {
        throw new ConflictException(
          `La recette utilise déjà « ${target.name} » avec une autre unité : corrige-la d'abord`,
        );
      }
      await manager.query(
        `UPDATE meal_ingredients mi SET ingredient_id = $2
         WHERE ingredient_id = $1 AND NOT EXISTS (
           SELECT 1 FROM meal_ingredients o
           WHERE o.meal_id = mi.meal_id AND o.ingredient_id = $2)`,
        [id, targetId],
      );

      // Garde la coche de l'article ; ceux qui doublonneraient partent en cascade
      // avec l'ingrédient, et la réconciliation refait les quantités.
      await manager.query(
        `UPDATE shopping_list_items i
         SET ingredient_id = $2, name = CASE WHEN i.name = $3 THEN $4 ELSE i.name END
         WHERE i.ingredient_id = $1 AND NOT EXISTS (
           SELECT 1 FROM shopping_list_items o
           WHERE o.plan_id = i.plan_id AND o.ingredient_id = $2
             AND o.unit = i.unit AND o.source = 'DERIVED')`,
        [id, targetId, source.name, target.name],
      );
      await manager.query(
        `DELETE FROM ingredients WHERE id = $1 AND NOT EXISTS (
           SELECT 1 FROM meal_ingredients WHERE ingredient_id = $1)`,
        [id],
      );
      for (const plan of plans) {
        await reconcileDerived(manager, plan.id);
      }
      return target;
    });
  }

  // La recette en attente est ce qui donne à l'admin un droit de regard : hors
  // de là, l'ingrédient d'un compte reste introuvable pour lui.
  private async findSubmitted(
    manager: EntityManager,
    id: string,
  ): Promise<Ingredient> {
    const ingredient = await manager
      .createQueryBuilder(Ingredient, 'ingredient')
      .where('ingredient.id = :id AND ingredient.user_id IS NOT NULL', { id })
      .andWhere(
        `EXISTS (SELECT 1 FROM meal_ingredients mi JOIN meals m ON m.id = mi.meal_id
         WHERE mi.ingredient_id = ingredient.id AND m.status = 'PENDING')`,
      )
      .getOne();
    if (!ingredient) {
      throw new NotFoundException('Ingrédient en attente introuvable');
    }
    return ingredient;
  }
}
