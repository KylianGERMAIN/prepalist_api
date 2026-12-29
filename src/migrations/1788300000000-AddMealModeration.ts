import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMealModeration1788300000000 implements MigrationInterface {
  name = 'AddMealModeration1788300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "meals" ADD "submitted_by" uuid, ADD "submitted_at" TIMESTAMP WITH TIME ZONE, ADD "review_note" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "meals" ADD CONSTRAINT "FK_meals_submitted_by" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE SET NULL`,
    );
    // Aligne les données avant la contrainte : une seule ligne hors règle
    // empêcherait l'API de démarrer, les migrations tournant au lancement.
    await queryRunner.query(
      `UPDATE "meals" SET "status" = 'PUBLISHED' WHERE "user_id" IS NULL AND "status" <> 'PUBLISHED'`,
    );
    await queryRunner.query(
      `UPDATE "meals" SET "submitted_by" = "user_id", "user_id" = NULL WHERE "user_id" IS NOT NULL AND "status" = 'PUBLISHED'`,
    );
    await queryRunner.query(
      `ALTER TABLE "meals" ADD CONSTRAINT "CHK_meals_published_is_catalog" CHECK (("status" = 'PUBLISHED') = ("user_id" IS NULL))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "meals" DROP CONSTRAINT "CHK_meals_published_is_catalog"`,
    );
    await queryRunner.query(
      `ALTER TABLE "meals" DROP CONSTRAINT "FK_meals_submitted_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "meals" DROP COLUMN "review_note", DROP COLUMN "submitted_at", DROP COLUMN "submitted_by"`,
    );
  }
}
