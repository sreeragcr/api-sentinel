import { describe, expect, it, vi } from 'vitest';
import { Email } from '../../domain/value-objects/email.value-object.js';
import { User } from '../../domain/entities/user.entity.js';
import { InvalidCredentialsError } from '../errors/invalid-credentials.error.js';
import { UserNotFoundError } from '../errors/user-not-found.error.js';
import { GetCurrentUserUseCase } from './get-current-user.use-case.js';

describe('GetCurrentUserUseCase', () => {
  const repository = { findById: vi.fn() };
  const useCase = new GetCurrentUserUseCase(repository as never);
  const user = User.create({ id: 'user-123', email: Email.create('user@example.com'), name: 'User', passwordHash: 'hash' });

  it('returns a safe profile for an active user', async () => {
    repository.findById.mockResolvedValue(user);
    const result = await useCase.execute(user.id);
    expect(result).toMatchObject({ id: user.id, email: 'user@example.com', name: 'User', isActive: true });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('rejects a missing user', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(useCase.execute('missing')).rejects.toBeInstanceOf(UserNotFoundError);
  });

  it('rejects an inactive user generically', async () => {
    repository.findById.mockResolvedValue(user.deactivate());
    await expect(useCase.execute(user.id)).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('propagates repository errors', async () => {
    const error = new Error('database unavailable');
    repository.findById.mockRejectedValue(error);
    await expect(useCase.execute(user.id)).rejects.toBe(error);
  });
});
