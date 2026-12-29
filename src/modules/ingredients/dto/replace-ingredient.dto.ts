import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ReplaceIngredientDto {
  @ApiProperty({ description: 'Ingrédient du catalogue à utiliser à la place' })
  @IsUUID()
  ingredientId!: string;
}
