import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { MoveSlotDto } from './dto/move-slot.dto';
import { PlanDto } from './dto/plan.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { PlanService } from './plan.service';

@ApiTags('plan')
@ApiBearerAuth()
@Controller('plan')
export class PlanController {
  constructor(private readonly plan: PlanService) {}

  @Get()
  @ApiOperation({
    summary: 'Plan courant de l’utilisateur, créé vide au premier accès',
  })
  @ApiOkResponse({ type: PlanDto })
  find(@CurrentUser('id') userId: string) {
    return this.plan.ensureForUser(userId);
  }

  @Post('generate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remplit les créneaux vides par tirage pondéré' })
  @ApiOkResponse({ type: PlanDto })
  generate(@CurrentUser('id') userId: string) {
    return this.plan.generate(userId);
  }

  @Patch('slots/:slotId')
  @ApiOperation({ summary: 'Met à jour un créneau (repas / portions)' })
  @ApiOkResponse({ type: PlanDto })
  updateSlot(
    @CurrentUser('id') userId: string,
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Body() dto: UpdateSlotDto,
  ) {
    return this.plan.updateSlot(userId, slotId, dto);
  }

  @Post('slots/:slotId/suggest')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Remplace le repas d’un créneau par un autre, tiré au sort',
  })
  @ApiOkResponse({ type: PlanDto })
  suggest(
    @CurrentUser('id') userId: string,
    @Param('slotId', ParseUUIDPipe) slotId: string,
  ) {
    return this.plan.suggest(userId, slotId);
  }

  @Post('slots/:slotId/move')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Déplace le contenu d’un créneau vers un autre, en l’échangeant si la cible est occupée',
  })
  @ApiOkResponse({ type: PlanDto })
  moveSlot(
    @CurrentUser('id') userId: string,
    @Param('slotId', ParseUUIDPipe) slotId: string,
    @Body() dto: MoveSlotDto,
  ) {
    return this.plan.moveSlot(userId, slotId, dto.targetSlotId);
  }

  @Delete('slots')
  @ApiOperation({
    summary:
      'Vide les créneaux du plan et les items dérivés de la liste (les items manuels sont conservés)',
  })
  @ApiOkResponse({ type: PlanDto })
  clear(@CurrentUser('id') userId: string) {
    return this.plan.clearSlots(userId);
  }
}
