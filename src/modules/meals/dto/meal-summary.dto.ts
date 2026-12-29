import { ApiProperty } from '@nestjs/swagger';
import { MealStatus } from '../entities/meal.entity';

/** `ingredients` absent par choix : seul GET /meals/:id les charge. */
export class MealSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Compte propriétaire, null pour une recette de l’application.',
  })
  userId!: string | null;

  @ApiProperty({ enum: MealStatus })
  status!: MealStatus;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date de proposition, tant que la recette est en attente.',
  })
  submittedAt!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Motif du refus, jusqu’à la proposition suivante.',
  })
  reviewNote!: string | null;

  @ApiProperty({ type: Number, nullable: true, minimum: 1, maximum: 5 })
  rating!: number | null;

  @ApiProperty({ type: [String] })
  tags!: string[];

  @ApiProperty({
    description: '0 = repas à compléter, absent de la liste de courses.',
  })
  ingredientCount!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;
}
