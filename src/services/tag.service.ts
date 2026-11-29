import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Tag } from '../entities/Tag';
import { ContactMessage } from '../entities/ContactMessage';
import { CreateTagDTO, UpdateTagDTO } from '../dto/tag.dto';
import { ConflictError, NotFoundError } from '../errors/AppError';

/**
 * Domain logic for tag CRUD and message<->tag association. All not-found and
 * conflict conditions are raised as typed AppErrors and rendered by the
 * centralized error middleware.
 */
class TagService {
  private get tagRepo(): Repository<Tag> {
    return AppDataSource.getRepository(Tag);
  }

  private get messageRepo(): Repository<ContactMessage> {
    return AppDataSource.getRepository(ContactMessage);
  }

  listTags(): Promise<Tag[]> {
    return this.tagRepo.find({ order: { id: 'ASC' } });
  }

  async createTag(dto: CreateTagDTO): Promise<Tag> {
    await this.assertNameAvailable(dto.name);
    const tag = this.tagRepo.create({ name: dto.name, color: dto.color });
    return this.tagRepo.save(tag);
  }

  async updateTag(id: number, dto: UpdateTagDTO): Promise<Tag> {
    const tag = await this.tagRepo.findOne({ where: { id } });
    if (!tag) {
      throw new NotFoundError('Tag not found');
    }
    await this.assertNameAvailable(dto.name, id);
    tag.name = dto.name;
    if (dto.color) {
      tag.color = dto.color;
    }
    return this.tagRepo.save(tag);
  }

  async deleteTag(id: number): Promise<void> {
    const tag = await this.tagRepo.findOne({ where: { id } });
    if (!tag) {
      throw new NotFoundError('Tag not found');
    }
    // The message_tags FK is ON DELETE CASCADE, so removing the tag detaches it
    // from every message automatically.
    await this.tagRepo.delete(id);
  }

  async addTagToMessage(msgId: number, tagId: number): Promise<void> {
    const msg = await this.messageRepo.findOne({ where: { id: msgId }, relations: { tags: true } });
    const tag = await this.tagRepo.findOne({ where: { id: tagId } });
    if (!msg || !tag) {
      throw new NotFoundError('Message or tag not found');
    }
    if (!msg.tags.some((t) => t.id === tagId)) {
      msg.tags.push(tag);
      await this.messageRepo.save(msg);
    }
  }

  async removeTagFromMessage(msgId: number, tagId: number): Promise<void> {
    const msg = await this.messageRepo.findOne({ where: { id: msgId }, relations: { tags: true } });
    const tag = await this.tagRepo.findOne({ where: { id: tagId } });
    if (!msg || !tag) {
      throw new NotFoundError('Message or tag not found');
    }
    msg.tags = msg.tags.filter((t) => t.id !== tagId);
    await this.messageRepo.save(msg);
  }

  /** Reject a name that collides (case-insensitively) with an existing tag. */
  private async assertNameAvailable(name: string, exceptId?: number): Promise<void> {
    const qb = this.tagRepo
      .createQueryBuilder('t')
      .where('LOWER(t.name) = LOWER(:name)', { name });
    if (exceptId != null) {
      qb.andWhere('t.id != :exceptId', { exceptId });
    }
    const existing = await qb.getOne();
    if (existing) {
      throw new ConflictError(`Tag '${name}' already exists`);
    }
  }
}

export const tagService = new TagService();
