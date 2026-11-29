import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToMany,
} from 'typeorm';
import { ContactMessage } from './ContactMessage';

/**
 * A label used to categorize contact messages. Maps to the `tags` table from
 * InitialPostgresSchema.
 */
@Entity({ name: 'tags' })
export class Tag {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 100, unique: true })
  name!: string;

  /** Custom pill color as a 6-digit hex string, e.g. '#0284c7'. Enforced by
   *  the chk_tags_color_hex CHECK constraint (see MigrateTagColorsToHex). */
  @Column({ type: 'varchar', length: 50, default: '#0284c7' })
  color!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @ManyToMany(() => ContactMessage, (message) => message.tags)
  messages!: ContactMessage[];
}
