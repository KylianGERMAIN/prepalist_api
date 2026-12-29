import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateMealDto } from './create-meal.dto';

export class UpdateMealDto extends PartialType(
  OmitType(CreateMealDto, ['isPrivate']),
) {}
