import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

export class ApproveMealDto {
  @ApiProperty({
    format: 'date-time',
    description:
      'Celui de la file : une recette retirée puis reproposée entre-temps est refusée (409)',
  })
  @IsISO8601({ strict: true })
  submittedAt!: string;
}
