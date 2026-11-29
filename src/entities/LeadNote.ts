import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { bigintTransformer } from './transformers';

/**
 * A private, staff-only note attached to a lead. Notes form an append-only
 * internal thread visible in the admin CRM drawer — they are NEVER exposed on
 * any public endpoint or included in client-facing quotation PDFs.
 *
 * Maps to the `lead_notes` table (AddLeadNotes migration); `lead_id` is a
 * CASCADE FK so deleting a lead removes its notes.
 */
@Entity({ name: 'lead_notes' })
export class LeadNote {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index('idx_lead_notes_lead_id')
  @Column({ name: 'lead_id', type: 'bigint', transformer: bigintTransformer })
  leadId!: number;

  /** The admin username that authored the note (from the session). */
  @Column({ type: 'varchar', length: 150 })
  author!: string;

  @Column({ type: 'text' })
  body!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
