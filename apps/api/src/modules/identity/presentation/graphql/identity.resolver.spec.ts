import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { GraphQLError } from 'graphql';

import { DuplicateUserEmailError } from '../../application/errors/duplicate-user-email.error.js';
import type { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case.js';
import { InvalidEmailError } from '../../domain/errors/invalid-email.error.js';
import { InvalidCredentialsError } from '../../application/errors/invalid-credentials.error.js';
import type { AuthenticateUserUseCase } from '../../application/use-cases/authenticate-user.use-case.js';
import type { GetCurrentUserUseCase } from '../../application/use-cases/get-current-user.use-case.js';
import { UserNotFoundError } from '../../application/errors/user-not-found.error.js';
import { IdentityResolver } from './identity.resolver.js';

describe('IdentityResolver', () => {
  const execute = vi.fn<RegisterUserUseCase['execute']>();
  const useCase = { execute } as unknown as RegisterUserUseCase;
  const authenticateExecute = vi.fn<AuthenticateUserUseCase['execute']>();
  const authenticateUseCase = { execute: authenticateExecute } as unknown as AuthenticateUserUseCase;
  const currentUserExecute = vi.fn<GetCurrentUserUseCase['execute']>();
  const currentUserUseCase = { execute: currentUserExecute } as unknown as GetCurrentUserUseCase;
  let resolver: IdentityResolver;

  beforeEach(() => {
    execute.mockReset();
    authenticateExecute.mockReset();
    currentUserExecute.mockReset();
    resolver = new IdentityResolver(useCase, authenticateUseCase, currentUserUseCase);
  });

  it('delegates registration and returns the safe result', async () => {
    const result = {
      id: 'user-123',
      email: 'user@example.com',
      name: 'User',
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    };
    execute.mockResolvedValue(result);

    await expect(
      resolver.registerUser({
        name: 'User',
        email: 'USER@example.com',
        password: 'secret',
      }),
    ).resolves.toBe(result);
    expect(execute).toHaveBeenCalledWith({
      name: 'User',
      email: 'USER@example.com',
      password: 'secret',
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('maps duplicate email errors to CONFLICT', async () => {
    execute.mockRejectedValue(new DuplicateUserEmailError('user@example.com'));

    await expect(
      resolver.registerUser({
        name: 'User',
        email: 'user@example.com',
        password: 'secret',
      }),
    ).rejects.toMatchObject({
      extensions: { code: 'CONFLICT' },
    } satisfies Partial<GraphQLError>);
  });

  it('maps domain validation errors to BadRequestException', async () => {
    execute.mockRejectedValue(new InvalidEmailError('Invalid email format'));

    await expect(
      resolver.registerUser({
        name: 'User',
        email: 'invalid',
        password: 'secret',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('propagates unexpected errors', async () => {
    const error = new Error('Database unavailable');
    execute.mockRejectedValue(error);

    await expect(
      resolver.registerUser({
        name: 'User',
        email: 'user@example.com',
        password: 'secret',
      }),
    ).rejects.toBe(error);
  });

  it('delegates login and returns the access token with a safe profile', async () => {
    const result = {
      accessToken: 'token',
      user: { id: 'user-123', email: 'user@example.com', name: 'User', isActive: true, createdAt: new Date(), updatedAt: new Date() },
    };
    authenticateExecute.mockResolvedValue(result);
    await expect(resolver.login({ email: 'user@example.com', password: 'secret' })).resolves.toBe(result);
    expect(authenticateExecute).toHaveBeenCalledWith({ email: 'user@example.com', password: 'secret' });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('maps invalid credentials to a generic UNAUTHENTICATED error', async () => {
    authenticateExecute.mockRejectedValue(new InvalidCredentialsError());
    await expect(resolver.login({ email: 'user@example.com', password: 'secret' })).rejects.toMatchObject({
      extensions: { code: 'UNAUTHENTICATED' },
      message: 'Invalid email or password',
    });
  });

  it('propagates unexpected login errors', async () => {
    const error = new Error('token provider unavailable');
    authenticateExecute.mockRejectedValue(error);
    await expect(resolver.login({ email: 'user@example.com', password: 'secret' })).rejects.toBe(error);
  });

  it('delegates me using the authenticated principal and returns the safe profile', async () => {
    const profile = { id: 'user-123', email: 'user@example.com', name: 'User', isActive: true, createdAt: new Date(), updatedAt: new Date() };
    currentUserExecute.mockResolvedValue(profile);
    const principal = { userId: 'user-123' };
    await expect(resolver.me(principal)).resolves.toBe(profile);
    expect(currentUserExecute).toHaveBeenCalledWith('user-123');
    expect(profile).not.toHaveProperty('passwordHash');
  });

  it('maps missing current users to UNAUTHENTICATED', async () => {
    currentUserExecute.mockRejectedValue(new UserNotFoundError('user-123'));
    await expect(resolver.me({ userId: 'user-123' })).rejects.toMatchObject({
      message: 'Authentication required', extensions: { code: 'UNAUTHENTICATED' },
    });
  });
});
