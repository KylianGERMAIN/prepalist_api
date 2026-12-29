import { ApiProperty } from '@nestjs/swagger';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { MealIngredient } from './meal-ingredient.entity';

export enum MealStatus {
  PRIVATE = 'PRIVATE',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
}

@Entity('meals')
@Check(
  'CHK_meals_published_is_catalog',
  `("status" = 'PUBLISHED') = ("user_id" IS NULL)`,
)
export class Meal {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty()
  @Column()
  name!: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_meals_user' })
  user?: User | null;

  /** `null` = recette du catalogue, sans compte propriétaire : toujours `PUBLISHED`, et réciproquement. */
  @ApiProperty({ type: String, nullable: true })
  @Index('IDX_meals_user')
  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ApiProperty({ enum: MealStatus })
  @Column({ type: 'enum', enum: MealStatus, default: MealStatus.PRIVATE })
  status!: MealStatus;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'submitted_by',
    foreignKeyConstraintName: 'FK_meals_submitted_by',
  })
  submitter?: User | null;

  /** Auteur d'une recette acceptée. Hors des SELECT par défaut : l'identité d'un autre compte ne sort pas de l'API. */
  @Column({
    name: 'submitted_by',
    type: 'uuid',
    nullable: true,
    select: false,
  })
  submittedBy?: string | null;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt!: Date | null;

  /** Motif du dernier refus, effacé à la proposition suivante. */
  @Column({ name: 'review_note', type: 'text', nullable: true })
  reviewNote!: string | null;

  @ApiProperty({ type: [String] })
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  tags!: string[];

  /** Hors des SELECT par défaut : seul le détail (`MealsService.findOne`) la charge. */
  @Column({ type: 'text', nullable: true, select: false })
  description?: string | null;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ApiProperty({ type: () => [MealIngredient] })
  @OneToMany(() => MealIngredient, (mi) => mi.meal, {
    cascade: true,
    orphanedRowAction: 'delete',
  })
  ingredients!: MealIngredient[];
}
