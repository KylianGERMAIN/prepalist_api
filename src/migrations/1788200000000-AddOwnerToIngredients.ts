import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOwnerToIngredients1788200000000 implements MigrationInterface {
  name = 'AddOwnerToIngredients1788200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "ingredients" ADD "user_id" uuid`);
    await queryRunner.query(
      `ALTER TABLE "ingredients" ADD CONSTRAINT "FK_ingredients_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(`DROP INDEX "UQ_ingredients_name_lower"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_ingredients_name_lower" ON "ingredients" (LOWER("name")) WHERE "user_id" IS NULL`,
    );
    // Une seule expression : avec `user_id` en colonne, TypeORM croit l'index
    // réduit à elle, et `migration:generate` propose de le recréer ainsi.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_ingredients_user_name_lower" ON "ingredients" (("user_id"::text || LOWER("name"))) WHERE "user_id" IS NOT NULL`,
    );
  }

  // Échoue si deux comptes ont le même ingrédient, ou si l'un double le catalogue :
  // les départager est une décision, pas un effet de bord d'un retour arrière.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UQ_ingredients_user_name_lower"`);
    await queryRunner.query(`DROP INDEX "UQ_ingredients_name_lower"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_ingredients_name_lower" ON "ingredients" (LOWER("name"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "ingredients" DROP CONSTRAINT "FK_ingredients_user"`,
    );
    await queryRunner.query(`ALTER TABLE "ingredients" DROP COLUMN "user_id"`);
  }
}
