import { beforeEach, describe, expect, it, vi } from 'vitest';

import { InvalidCredentialsError } from '../errors/invalid-credentials.error.js';
import type { TokenProvider } from '../ports/token-provider.port.js';
import {
  AuthenticateUserUseCase,
} from './authenticate-user.use-case.js';
import type {
  LoggedInUser,
  LoginUserInput,
} from './login-user.use-case.js';
import { LoginUserUseCase } from './login-user.use-case.js';

describe('AuthenticateUserUseCase', () => {
  let loginUser: { execute: ReturnType<typeof vi.fn> };
  let tokenProvider: { signAccessToken: ReturnType<typeof vi.fn> };
  let useCase: AuthenticateUserUseCase;
  const input: LoginUserInput = { email: 'user@example.com', password: 'password' };
  const user: LoggedInUser = {
    id: '123e4567-e89b-12d3-a456-426614174000', email: 'user@example.com', name: 'User',
    isActive: true, createdAt: new Date(), updatedAt: new Date(),
  };

  beforeEach(() => {
    loginUser = { execute: vi.fn().mockResolvedValue(user) };
    tokenProvider = { signAccessToken: vi.fn().mockResolvedValue('access-token') };
    useCase = new AuthenticateUserUseCase(
      loginUser as unknown as LoginUserUseCase,
      tokenProvider as unknown as TokenProvider,
    );
  });

  it('returns an access token and safe user profile', async () => {
    const result = await useCase.execute(input);
    expect(result).toEqual({ accessToken: 'access-token', user });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('delegates credentials and signs for the authenticated user', async () => {
    await useCase.execute(input);
    expect(loginUser.execute).toHaveBeenCalledWith(input);
    expect(tokenProvider.signAccessToken).toHaveBeenCalledWith(user.id);
  });

  it('does not issue a token when credentials are invalid', async () => {
    const error = new InvalidCredentialsError();
    loginUser.execute.mockRejectedValue(error);
    await expect(useCase.execute(input)).rejects.toBe(error);
    expect(tokenProvider.signAccessToken).not.toHaveBeenCalled();
  });

  it('propagates token-provider errors', async () => {
    const error = new Error('token provider unavailable');
    tokenProvider.signAccessToken.mockRejectedValue(error);
    await expect(useCase.execute(input)).rejects.toBe(error);
  });
});
