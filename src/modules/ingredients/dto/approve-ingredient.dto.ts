import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Aisle } from '../../../common/aisle';
import { Trim } from '../../../common/trim';

export class ApproveIngredientDto {
  @ApiProperty({ enum: Aisle })
  @IsEnum(Aisle)
  aisle!: Aisle;

  @ApiProperty({ required: false, description: 'Nom corrigé, si besoin' })
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;
}
