import { beforeEach, describe, expect, it, vi } from 'vitest';

import { InvalidCredentialsError } from '../errors/invalid-credentials.error.js';
import type { PasswordHasher } from '../ports/password-hasher.port.js';
import type { UserRepository } from '../ports/user.repository.js';
import { Email } from '../../domain/value-objects/email.value-object.js';
import { User } from '../../domain/entities/user.entity.js';
import { LoginUserUseCase } from './login-user.use-case.js';

describe('LoginUserUseCase', () => {
  const findByEmail = vi.fn<UserRepository['findByEmail']>();
  const verify = vi.fn<PasswordHasher['verify']>();

  const userRepository: UserRepository = {
    findByEmail,
    save: vi.fn(),
    update: vi.fn(),
    findById: vi.fn(),
  };
  const passwordHasher: PasswordHasher = {
    hash: vi.fn(),
    verify,
  };

  let useCase: LoginUserUseCase;

  const createUser = (active = true) =>
    User.reconstitute({
      id: 'user-123',
      email: Email.create('user@example.com'),
      name: 'API Sentinel User',
      passwordHash: 'stored-password-hash',
      isActive: active,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    });

  beforeEach(() => {
    findByEmail.mockReset();
    verify.mockReset();
    findByEmail.mockResolvedValue(createUser());
    verify.mockResolvedValue(true);
    useCase = new LoginUserUseCase(userRepository, passwordHasher);
  });

  it('logs in successfully and returns a safe result', async () => {
    const result = await useCase.execute({
      email: 'user@example.com',
      password: 'plain-password',
    });

    expect(result).toMatchObject({
      id: 'user-123',
      email: 'user@example.com',
      name: 'API Sentinel User',
      isActive: true,
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('normalizes email before repository lookup', async () => {
    await useCase.execute({
      email: '  USER@Example.COM ',
      password: 'plain-password',
    });

    expect(findByEmail).toHaveBeenCalledWith('user@example.com');
  });

  it('rejects an unknown email without calling the verifier', async () => {
    findByEmail.mockResolvedValue(null);

    await expect(
      useCase.execute({ email: 'unknown@example.com', password: 'secret' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects an incorrect password with generic credentials error', async () => {
    verify.mockResolvedValue(false);

    await expect(
      useCase.execute({ email: 'user@example.com', password: 'wrong' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(verify).toHaveBeenCalledWith(
      'stored-password-hash',
      'wrong',
    );
  });

  it('rejects inactive accounts with the same generic error', async () => {
    findByEmail.mockResolvedValue(createUser(false));

    await expect(
      useCase.execute({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects invalid email before repository lookup', async () => {
    await expect(
      useCase.execute({ email: 'invalid-email', password: 'secret' }),
    ).rejects.toThrow();
    expect(findByEmail).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
  });

  it('propagates repository failures', async () => {
    const error = new Error('Database unavailable');
    findByEmail.mockRejectedValue(error);

    await expect(
      useCase.execute({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toBe(error);
  });

  it('propagates password verification failures', async () => {
    const error = new Error('Verification unavailable');
    verify.mockRejectedValue(error);

    await expect(
      useCase.execute({ email: 'user@example.com', password: 'secret' }),
    ).rejects.toBe(error);
  });
});
