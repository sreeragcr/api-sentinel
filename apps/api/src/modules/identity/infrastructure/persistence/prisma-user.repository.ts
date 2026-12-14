import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';

import { DuplicateUserEmailError } from '../../application/errors/duplicate-user-email.error.js';
import { UserNotFoundError } from '../../application/errors/user-not-found.error.js';
import type { UserRepository } from '../../application/ports/user.repository.js';
import { User } from '../../domain/entities/user.entity.js';
import { Email } from '../../domain/value-objects/email.value-object.js';

@Injectable()
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(user: User): Promise<User> {
    try {
      const record = await this.prisma.user.create({
        data: this.persistenceData(user),
      });

      return this.toDomainEntity(record);
    } catch (error: unknown) {
      if (this.hasCode(error, 'P2002')) {
        throw new DuplicateUserEmailError(user.email.value);
      }

      throw error;
    }
  }

  async update(user: User): Promise<User> {
    try {
      const record = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          name: user.name,
          passwordHash: user.passwordHash,
          isActive: user.isActive,
          updatedAt: user.updatedAt,
        },
      });

      return this.toDomainEntity(record);
    } catch (error: unknown) {
      if (this.hasCode(error, 'P2025')) {
        throw new UserNotFoundError(user.id);
      }

      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { id },
    });

    return record ? this.toDomainEntity(record) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { email },
    });

    return record ? this.toDomainEntity(record) : null;
  }

  private persistenceData(user: User) {
    return {
      id: user.id,
      email: user.email.value,
      name: user.name,
      passwordHash: user.passwordHash,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private toDomainEntity(record: {
    id: string;
    email: string;
    name: string;
    passwordHash: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): User {
    return User.reconstitute({
      id: record.id,
      email: Email.reconstitute(record.email),
      name: record.name,
      passwordHash: record.passwordHash,
      isActive: record.isActive,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  private hasCode(error: unknown, code: string): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === code
    );
  }
}
