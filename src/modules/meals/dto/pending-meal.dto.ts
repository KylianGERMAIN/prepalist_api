import { ApiProperty } from '@nestjs/swagger';
import { MealDto } from './meal.dto';

export class SimilarMealDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;
}

export class PendingMealDto extends MealDto {
  @ApiProperty({
    type: [SimilarMealDto],
    description: 'Recettes du catalogue au nom proche : doublons possibles.',
  })
  similar!: SimilarMealDto[];
}
