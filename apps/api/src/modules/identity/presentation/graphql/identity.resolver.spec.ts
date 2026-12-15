import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { GraphQLError } from 'graphql';

import { DuplicateUserEmailError } from '../../application/errors/duplicate-user-email.error.js';
import type { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case.js';
import { InvalidEmailError } from '../../domain/errors/invalid-email.error.js';
import { IdentityResolver } from './identity.resolver.js';

describe('IdentityResolver', () => {
  const execute = vi.fn<RegisterUserUseCase['execute']>();
  const useCase = { execute } as unknown as RegisterUserUseCase;
  let resolver: IdentityResolver;

  beforeEach(() => {
    execute.mockReset();
    resolver = new IdentityResolver(useCase);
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
});
