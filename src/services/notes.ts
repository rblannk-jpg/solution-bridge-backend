import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { LeadNote } from '../entities/LeadNote';
import { LeadRfq } from '../entities/LeadRfq';
import { NotFoundError } from '../errors/AppError';

/**
 * Private staff-note thread per lead. Notes are internal only — no public route
 * reads them and they are never rendered into client-facing quotation PDFs.
 */
class NotesService {
  private get noteRepo(): Repository<LeadNote> {
    return AppDataSource.getRepository(LeadNote);
  }

  private get leadRepo(): Repository<LeadRfq> {
    return AppDataSource.getRepository(LeadRfq);
  }

  /** Oldest-first thread for a lead (chronological reading order). */
  async listNotes(leadId: number): Promise<LeadNote[]> {
    return this.noteRepo.find({
      where: { leadId },
      order: { createdAt: 'ASC' },
    });
  }

  /** Append a note authored by the given staff user. */
  async addNote(leadId: number, author: string, body: string): Promise<LeadNote> {
    const lead = await this.leadRepo.findOne({ where: { id: leadId } });
    if (!lead) {
      throw new NotFoundError('Lead not found');
    }
    const note = this.noteRepo.create({ leadId, author, body });
    return this.noteRepo.save(note);
  }
}

export const notesService = new NotesService();
