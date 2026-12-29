import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApproveMealDto } from './approve-meal.dto';

export class RejectMealDto extends ApproveMealDto {
  @ApiProperty({ maxLength: 500, description: 'Motif, lu par l’auteur' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note!: string;
}
