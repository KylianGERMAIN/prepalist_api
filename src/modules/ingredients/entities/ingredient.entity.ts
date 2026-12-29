import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Aisle } from '../../../common/aisle';
import { Unit } from '../../../common/unit';
import { User } from '../../users/entities/user.entity';

@Entity('ingredients')
export class Ingredient {
  @ApiProperty()
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty()
  // Unicité sur LOWER(name), dans le catalogue et par compte : deux index
  // partiels déclarés en migration.
  @Column()
  name!: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_ingredients_user',
  })
  user?: User | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'null = catalogue commun ; sinon compte qui l’a créé, seul à le voir.',
  })
  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ApiProperty({ enum: Unit, nullable: true })
  @Column({
    name: 'default_unit',
    type: 'enum',
    enum: Unit,
    enumName: 'unit_enum',
    nullable: true,
  })
  defaultUnit!: Unit | null;

  @ApiProperty({ enum: Aisle, nullable: true })
  @Column({ type: 'enum', enum: Aisle, enumName: 'aisle_enum', nullable: true })
  aisle!: Aisle | null;
}
