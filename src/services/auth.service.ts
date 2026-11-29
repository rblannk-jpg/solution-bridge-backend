import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { AppDataSource } from '../data-source';
import { AdminUser } from '../entities/AdminUser';
import { generateToken } from '../utils/jwt';
import { ChangePasswordDTO, LoginDTO } from '../dto/auth.dto';
import { UnauthorizedError, ValidationError } from '../errors/AppError';

export interface VerifiedAdmin {
  username: string;
  role: string;
  source: 'db' | 'env';
}

export interface AdminAccountProfile {
  username: string;
  email: string | null;
  role: string;
  source: 'db' | 'env';
  lastLoginAt: Date | null;
}

const BCRYPT_ROUNDS = 10;

function constantTimeMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvAdminCredentials(): { username: string; password: string } {
  return {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123',
  };
}

/**
 * Authentication & admin account domain logic.
 * Checks `admin_users` (bcrypt hash in PostgreSQL) first when initialized, and
 * falls back to `.env` super-admin credentials if no DB record exists yet for
 * that username. Once an admin updates their password, the DB row takes over.
 */
class AuthService {
  async verifyAdminCredentials(
    username: string,
    password: string
  ): Promise<VerifiedAdmin | null> {
    if (!username || !password) return null;

    if (AppDataSource.isInitialized) {
      const repo = AppDataSource.getRepository(AdminUser);
      const dbUser = await repo.findOneBy({ username });
      if (dbUser) {
        if (!dbUser.isActive) return null;
        const ok = await bcrypt.compare(password, dbUser.passwordHash);
        if (!ok) return null;
        dbUser.lastLoginAt = new Date();
        await repo.save(dbUser);
        return { username: dbUser.username, role: dbUser.role, source: 'db' };
      }
    }

    const envCreds = getEnvAdminCredentials();
    if (
      constantTimeMatch(username, envCreds.username) &&
      constantTimeMatch(password, envCreds.password)
    ) {
      return { username: envCreds.username, role: 'super_admin', source: 'env' };
    }

    return null;
  }

  /** Verify credentials and issue a signed JWT, or throw 401. */
  async login(dto: LoginDTO): Promise<{ token: string }> {
    const verified = await this.verifyAdminCredentials(dto.username, dto.password);
    if (!verified) {
      throw new UnauthorizedError('Invalid username or password');
    }
    return { token: generateToken(verified.username) };
  }

  async getAccountProfile(username: string): Promise<AdminAccountProfile> {
    if (AppDataSource.isInitialized) {
      const dbUser = await AppDataSource.getRepository(AdminUser).findOneBy({ username });
      if (dbUser) {
        return {
          username: dbUser.username,
          email: dbUser.email,
          role: dbUser.role,
          source: 'db',
          lastLoginAt: dbUser.lastLoginAt,
        };
      }
    }
    return {
      username,
      email: null,
      role: 'super_admin',
      source: 'env',
      lastLoginAt: null,
    };
  }

  async updatePassword(
    username: string,
    dto: ChangePasswordDTO
  ): Promise<{ updated: true; username: string }> {
    const verified = await this.verifyAdminCredentials(username, dto.currentPassword);
    if (!verified) {
      throw new UnauthorizedError('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new ValidationError('New password must be different from current password', [
        { field: 'newPassword', issue: 'New password must be different from current password' },
      ]);
    }

    const repo = AppDataSource.getRepository(AdminUser);
    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    let dbUser = await repo.findOneBy({ username });

    if (dbUser) {
      dbUser.passwordHash = passwordHash;
      await repo.save(dbUser);
    } else {
      dbUser = repo.create({
        username,
        email: null,
        passwordHash,
        role: verified.role,
        isActive: true,
        lastLoginAt: new Date(),
      });
      await repo.save(dbUser);
    }

    return { updated: true, username };
  }
}

export const authService = new AuthService();
