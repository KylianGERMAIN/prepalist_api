import {
  Body,
  Controller,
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
import { ApproveIngredientDto } from './dto/approve-ingredient.dto';
import { CreateIngredientDto } from './dto/create-ingredient.dto';
import { IngredientQueryDto } from './dto/ingredient-query.dto';
import { ReplaceIngredientDto } from './dto/replace-ingredient.dto';
import { UpdateIngredientDto } from './dto/update-ingredient.dto';
import { Ingredient } from './entities/ingredient.entity';
import { IngredientsService } from './ingredients.service';

@ApiTags('ingredients')
@ApiBearerAuth()
@Controller('ingredients')
export class IngredientsController {
  constructor(private readonly ingredients: IngredientsService) {}

  @Get()
  @ApiOperation({ summary: 'Recherche dans le catalogue d’ingrédients' })
  @ApiOkResponse({ type: [Ingredient] })
  search(
    @CurrentUser('id') userId: string,
    @Query() query: IngredientQueryDto,
  ) {
    return this.ingredients.search(userId, query.search);
  }

  @Post()
  @ApiOperation({
    summary: 'Crée un ingrédient : personnel, ou au catalogue pour un admin',
  })
  @ApiCreatedResponse({ type: Ingredient })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateIngredientDto) {
    return this.ingredients.create(user, dto);
  }

  @Post(':id/approve')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Accepte au catalogue un ingrédient soumis (admin uniquement)',
  })
  @ApiOkResponse({ type: Ingredient })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveIngredientDto,
  ) {
    return this.ingredients.approve(id, dto);
  }

  @Post(':id/replace')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Remplace un ingrédient soumis par un du catalogue (admin uniquement)',
  })
  @ApiOkResponse({ type: Ingredient })
  replace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceIngredientDto,
  ) {
    return this.ingredients.replace(id, dto.ingredientId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Corrige le rayon ou l’unité par défaut d’un ingrédient (admin uniquement)',
  })
  @ApiOkResponse({ type: Ingredient })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIngredientDto,
  ) {
    return this.ingredients.update(id, dto);
  }
}
