import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import { DuplicateUserEmailError } from '../../application/errors/duplicate-user-email.error.js';
import { UserNotFoundError } from '../../application/errors/user-not-found.error.js';
import { Email } from '../../domain/value-objects/email.value-object.js';
import { User } from '../../domain/entities/user.entity.js';
import { PrismaUserRepository } from './prisma-user.repository.js';

describe('PrismaUserRepository', () => {
  const create = vi.fn();
  const update = vi.fn();
  const findUnique = vi.fn();

  const prisma = {
    user: { create, update, findUnique },
  };

  let repository: PrismaUserRepository;

  const user = () =>
    User.create({
      id: 'user-123',
      email: Email.create('User@example.com'),
      name: 'API Sentinel User',
      passwordHash: 'password-hash',
    });

  const record = () => {
    const value = user();

    return {
      id: value.id,
      email: value.email.value,
      name: value.name,
      passwordHash: value.passwordHash,
      isActive: value.isActive,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    };
  };

  beforeEach(() => {
    [create, update, findUnique].forEach((method) => method.mockReset());
    repository = new PrismaUserRepository(
      prisma as unknown as PrismaService,
    );
  });

  it('saves and reconstructs a User with email mapping', async () => {
    create.mockResolvedValue(record());
    const value = user();

    const result = await repository.save(value);

    expect(create).toHaveBeenCalledWith({
      data: {
        id: value.id,
        email: value.email.value,
        name: value.name,
        passwordHash: value.passwordHash,
        isActive: true,
        createdAt: value.createdAt,
        updatedAt: value.updatedAt,
      },
    });
    expect(result).toBeInstanceOf(User);
    expect(result.email).toBeInstanceOf(Email);
    expect(result.email.value).toBe('user@example.com');
  });

  it('translates duplicate email errors during save', async () => {
    create.mockRejectedValue({ code: 'P2002' });

    await expect(repository.save(user())).rejects.toBeInstanceOf(
      DuplicateUserEmailError,
    );
  });

  it('finds users by ID and returns null when missing', async () => {
    findUnique.mockResolvedValue(record());

    const result = await repository.findById('user-123');

    expect(findUnique).toHaveBeenCalledWith({ where: { id: 'user-123' } });
    expect(result).toMatchObject({ id: 'user-123' });

    findUnique.mockResolvedValue(null);
    await expect(repository.findById('missing')).resolves.toBeNull();
  });

  it('finds users by email and returns null when missing', async () => {
    findUnique.mockResolvedValue(record());

    const result = await repository.findByEmail('user@example.com');

    expect(findUnique).toHaveBeenCalledWith({
      where: { email: 'user@example.com' },
    });
    expect(result?.email.value).toBe('user@example.com');

    findUnique.mockResolvedValue(null);
    await expect(repository.findByEmail('missing@example.com')).resolves.toBeNull();
  });

  it('updates mutable fields without modifying email', async () => {
    const value = user().deactivate().changeName('Updated User');
    update.mockResolvedValue({
      ...record(),
      name: value.name,
      isActive: false,
      updatedAt: value.updatedAt,
    });

    await repository.update(value);

    expect(update).toHaveBeenCalledWith({
      where: { id: value.id },
      data: {
        name: value.name,
        passwordHash: value.passwordHash,
        isActive: false,
        updatedAt: value.updatedAt,
      },
    });
    expect(update.mock.calls[0][0].data).not.toHaveProperty('email');
  });

  it('translates missing-user update errors', async () => {
    update.mockRejectedValue({ code: 'P2025' });

    await expect(repository.update(user())).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
  });

  it('propagates unexpected database errors', async () => {
    const error = new Error('Database unavailable');
    create.mockRejectedValue(error);
    await expect(repository.save(user())).rejects.toBe(error);

    update.mockRejectedValue(error);
    await expect(repository.update(user())).rejects.toBe(error);

    findUnique.mockRejectedValue(error);
    await expect(repository.findById('user-123')).rejects.toBe(error);
  });
});
