import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';
import { IsISO8601, IsOptional } from 'class-validator';
import { CreateMealDto } from './create-meal.dto';

export class UpdateMealDto extends PartialType(
  OmitType(CreateMealDto, ['isPrivate']),
  { skipNullProperties: false },
) {
  @ApiProperty({
    required: false,
    format: 'date-time',
    description:
      'Exigé sur une recette en attente : celui de la file, 409 si elle a été reproposée depuis',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  submittedAt?: string;
}
