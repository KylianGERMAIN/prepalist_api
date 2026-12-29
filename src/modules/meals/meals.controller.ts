import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { ApproveMealDto } from './dto/approve-meal.dto';
import { CreateMealDto } from './dto/create-meal.dto';
import { MealQueryDto } from './dto/meal-query.dto';
import { MealDto } from './dto/meal.dto';
import { PaginatedMealsDto } from './dto/paginated-meals.dto';
import { PendingCountDto } from './dto/pending-count.dto';
import { PendingMealDto } from './dto/pending-meal.dto';
import { RejectMealDto } from './dto/reject-meal.dto';
import { TagCountDto } from './dto/tag-count.dto';
import { UpdateMealStateDto } from './dto/update-meal-state.dto';
import { UpdateMealDto } from './dto/update-meal.dto';
import { MealsService } from './meals.service';

@ApiTags('meals')
@ApiBearerAuth()
@Controller('meals')
export class MealsController {
  constructor(private readonly meals: MealsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Liste paginée du catalogue de repas (filtres tag/name/incomplete/mine)',
  })
  @ApiOkResponse({ type: PaginatedMealsDto })
  findAll(@CurrentUser('id') userId: string, @Query() query: MealQueryDto) {
    return this.meals.findAll(userId, query);
  }

  @Get('tags')
  @ApiOperation({ summary: 'Tags existants, les plus utilisés en tête' })
  @ApiOkResponse({ type: [TagCountDto] })
  tags(@CurrentUser('id') userId: string) {
    return this.meals.tags(userId);
  }

  @Get('pending')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Recettes à valider (admin uniquement)' })
  @ApiOkResponse({ type: [PendingMealDto] })
  pending(@CurrentUser() user: AuthUser) {
    return this.meals.pending(user);
  }

  @Get('pending/count')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Nombre de recettes à valider (admin uniquement)' })
  @ApiOkResponse({ type: PendingCountDto })
  countPending() {
    return this.meals.countPending();
  }

  @Post()
  @ApiOperation({
    summary: 'Crée un repas : privé, ou au catalogue pour un admin',
  })
  @ApiCreatedResponse({ type: MealDto })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateMealDto) {
    return this.meals.create(user, dto);
  }

  @Post(':id/copy')
  @ApiOperation({ summary: 'Copie une recette visible dans ses recettes' })
  @ApiCreatedResponse({ type: MealDto })
  copy(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.meals.copy(user, id);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Propose sa recette au catalogue' })
  @ApiOkResponse({ type: MealDto })
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meals.submit(user, id);
  }

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retire sa proposition' })
  @ApiOkResponse({ type: MealDto })
  withdraw(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meals.withdraw(user, id);
  }

  @Post(':id/approve')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Accepte une recette au catalogue (admin uniquement)',
  })
  @ApiOkResponse({ type: MealDto })
  approve(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveMealDto,
  ) {
    return this.meals.approve(user, id, dto.submittedAt);
  }

  @Post(':id/reject')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Refuse une recette, avec un motif (admin uniquement)',
  })
  @ApiNoContentResponse()
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RejectMealDto) {
    return this.meals.reject(id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Détail d’un repas (avec ingrédients)' })
  @ApiOkResponse({ type: MealDto })
  findOne(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meals.findOneFor(userId, id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Met à jour sa recette, ou celle du catalogue pour un admin',
  })
  @ApiOkResponse({ type: MealDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMealDto,
  ) {
    return this.meals.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Supprime sa recette, ou celle du catalogue pour un admin',
  })
  @ApiNoContentResponse()
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meals.remove(user, id);
  }

  @Patch(':id/state')
  @ApiOperation({
    summary: 'Note du repas pour le compte appelant',
  })
  @ApiOkResponse({ type: MealDto })
  updateState(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMealStateDto,
  ) {
    return this.meals.updateState(userId, id, dto);
  }
}
