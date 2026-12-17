import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GqlExecutionContext } from '@nestjs/graphql';

import { InvalidAccessTokenError } from '../../../application/errors/invalid-access-token.error.js';
import { InvalidCredentialsError } from '../../../application/errors/invalid-credentials.error.js';
import { UserNotFoundError } from '../../../application/errors/user-not-found.error.js';
import { GqlJwtAuthGuard } from './gql-jwt-auth.guard.js';

describe('GqlJwtAuthGuard', () => {
  const verifyAccessToken = vi.fn();
  const getCurrentUser = { execute: vi.fn() };
  const request: { headers: { authorization?: string }; principal?: { userId: string } } = { headers: {} };
  const gqlContext = { req: request };
  const executionContext = {} as never;
  let guard: GqlJwtAuthGuard;

  beforeEach(() => {
    verifyAccessToken.mockReset();
    getCurrentUser.execute.mockReset();
    getCurrentUser.execute.mockResolvedValue({ id: 'user-123', isActive: true });
    request.headers = {};
    delete request.principal;
    vi.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => gqlContext,
    } as never);
    guard = new GqlJwtAuthGuard({ verifyAccessToken } as never, getCurrentUser as never);
  });

  it('authenticates a valid Bearer token and attaches its subject', async () => {
    verifyAccessToken.mockResolvedValue({ sub: 'user-123' });
    request.headers.authorization = 'Bearer signed-token';
    await expect(guard.canActivate(executionContext)).resolves.toBe(true);
    expect(verifyAccessToken).toHaveBeenCalledWith('signed-token');
    expect(getCurrentUser.execute).toHaveBeenCalledWith('user-123');
    expect(request).toHaveProperty('principal', { userId: 'user-123' });
  });

  it.each([undefined, '', 'Basic abc', 'Bearer', 'Bearer   ', 'Bearer a b'])('rejects invalid authorization header: %s', async (authorization) => {
    request.headers.authorization = authorization;
    await expect(guard.canActivate(executionContext)).rejects.toMatchObject({
      message: 'Authentication required', extensions: { code: 'UNAUTHENTICATED' },
    });
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  it('maps invalid tokens without exposing token details', async () => {
    request.headers.authorization = 'Bearer secret-token';
    verifyAccessToken.mockRejectedValue(new InvalidAccessTokenError());
    await expect(guard.canActivate(executionContext)).rejects.toMatchObject({
      message: 'Authentication required', extensions: { code: 'UNAUTHENTICATED' },
    });
    await expect(guard.canActivate(executionContext)).rejects.not.toThrow('secret-token');
  });

  it('propagates unexpected provider errors', async () => {
    const error = new Error('provider unavailable');
    request.headers.authorization = 'Bearer signed-token';
    verifyAccessToken.mockRejectedValue(error);
    await expect(guard.canActivate(executionContext)).rejects.toBe(error);
  });

  it.each([new InvalidCredentialsError(), new UserNotFoundError('user-123')])('rejects inactive or missing users generically', async (error) => {
    request.headers.authorization = 'Bearer signed-token';
    verifyAccessToken.mockResolvedValue({ sub: 'user-123' });
    getCurrentUser.execute.mockRejectedValue(error);
    await expect(guard.canActivate(executionContext)).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
    expect(request).not.toHaveProperty('principal');
  });

  it('propagates user repository failures and does not attach a principal', async () => {
    const error = new Error('user repository unavailable');
    request.headers.authorization = 'Bearer signed-token';
    verifyAccessToken.mockResolvedValue({ sub: 'user-123' });
    getCurrentUser.execute.mockRejectedValue(error);
    await expect(guard.canActivate(executionContext)).rejects.toBe(error);
    expect(request).not.toHaveProperty('principal');
  });

  it('does not look up a user for invalid tokens', async () => {
    request.headers.authorization = 'Bearer signed-token';
    verifyAccessToken.mockRejectedValue(new InvalidAccessTokenError());
    await expect(guard.canActivate(executionContext)).rejects.toBeInstanceOf(Error);
    expect(getCurrentUser.execute).not.toHaveBeenCalled();
  });
});
