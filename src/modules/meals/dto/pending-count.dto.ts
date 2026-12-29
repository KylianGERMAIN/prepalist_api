import { ApiProperty } from '@nestjs/swagger';

export class PendingCountDto {
  @ApiProperty()
  count!: number;
}
