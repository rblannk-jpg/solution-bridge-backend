import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { ContactMessage } from '../entities/ContactMessage';
import { ContactSubmitDTO } from '../dto/contact.dto';

/**
 * Domain logic for public contact-message submissions. Controllers depend on
 * this service; the service is the only layer that touches the repository.
 */
class ContactService {
  private get repo(): Repository<ContactMessage> {
    return AppDataSource.getRepository(ContactMessage);
  }

  /** Persist a validated contact message and return the saved entity. */
  async createMessage(dto: ContactSubmitDTO): Promise<ContactMessage> {
    const message = this.repo.create({
      name: dto.name,
      email: dto.email,
      phoneNumber: dto.phoneNumber || undefined,
      subject: dto.subject,
      message: dto.message,
    });
    return this.repo.save(message);
  }
}

export const contactService = new ContactService();
