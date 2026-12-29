import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../../common/trim';
import { ApproveMealDto } from './approve-meal.dto';

export class RejectMealDto extends ApproveMealDto {
  @ApiProperty({ maxLength: 500, description: 'Motif, lu par l’auteur' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note!: string;
}
