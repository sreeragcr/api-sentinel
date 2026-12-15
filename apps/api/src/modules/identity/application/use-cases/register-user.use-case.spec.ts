import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DuplicateUserEmailError } from '../errors/duplicate-user-email.error.js';
import type { PasswordHasher } from '../ports/password-hasher.port.js';
import type { UserRepository } from '../ports/user.repository.js';
import { Email } from '../../domain/value-objects/email.value-object.js';
import { User } from '../../domain/entities/user.entity.js';
import { RegisterUserUseCase } from './register-user.use-case.js';

describe('RegisterUserUseCase', () => {
  const findByEmail = vi.fn<UserRepository['findByEmail']>();
  const save = vi.fn<UserRepository['save']>();
  const hash = vi.fn<PasswordHasher['hash']>();

  const userRepository: UserRepository = {
    findByEmail,
    save,
    update: vi.fn(),
    findById: vi.fn(),
  };
  const passwordHasher: PasswordHasher = {
    hash,
    verify: vi.fn(),
  };

  let useCase: RegisterUserUseCase;

  beforeEach(() => {
    findByEmail.mockReset();
    save.mockReset();
    hash.mockReset();
    findByEmail.mockResolvedValue(null);
    hash.mockResolvedValue('hashed-password');
    save.mockImplementation(async (user) => user);
    useCase = new RegisterUserUseCase(userRepository, passwordHasher);
  });

  it('registers a user and returns a safe result', async () => {
    const result = await useCase.execute({
      name: 'API Sentinel User',
      email: ' User@Example.COM ',
      password: 'plain-password',
    });

    expect(result).toMatchObject({
      email: 'user@example.com',
      name: 'API Sentinel User',
      isActive: true,
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0][0]).toBeInstanceOf(User);
  });

  it('normalizes email before repository lookup', async () => {
    await useCase.execute({
      name: 'User',
      email: '  USER+tag@Example.COM ',
      password: 'plain-password',
    });

    expect(findByEmail).toHaveBeenCalledWith('user+tag@example.com');
  });

  it('rejects duplicate email before hashing or saving', async () => {
    const existing = User.create({
      id: 'existing-user',
      email: Email.create('user@example.com'),
      name: 'Existing User',
      passwordHash: 'existing-hash',
    });
    findByEmail.mockResolvedValue(existing);

    await expect(
      useCase.execute({
        name: 'User',
        email: 'USER@example.com',
        password: 'plain-password',
      }),
    ).rejects.toBeInstanceOf(DuplicateUserEmailError);
    expect(hash).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('hashes the original plain-text password and persists only the hash', async () => {
    await useCase.execute({
      name: 'User',
      email: 'user@example.com',
      password: 'plain-password',
    });

    expect(hash).toHaveBeenCalledWith('plain-password');
    const savedUser = save.mock.calls[0][0];
    expect(savedUser.passwordHash).toBe('hashed-password');
    expect(savedUser.passwordHash).not.toBe('plain-password');
  });

  it('rejects invalid email before repository lookup', async () => {
    await expect(
      useCase.execute({
        name: 'User',
        email: 'invalid-email',
        password: 'plain-password',
      }),
    ).rejects.toThrow();
    expect(findByEmail).not.toHaveBeenCalled();
    expect(hash).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('propagates hashing failures', async () => {
    const error = new Error('Hashing unavailable');
    hash.mockRejectedValue(error);

    await expect(
      useCase.execute({
        name: 'User',
        email: 'user@example.com',
        password: 'plain-password',
      }),
    ).rejects.toBe(error);
    expect(save).not.toHaveBeenCalled();
  });

  it('propagates repository save failures', async () => {
    const error = new Error('Database unavailable');
    save.mockRejectedValue(error);

    await expect(
      useCase.execute({
        name: 'User',
        email: 'user@example.com',
        password: 'plain-password',
      }),
    ).rejects.toBe(error);
  });
});
