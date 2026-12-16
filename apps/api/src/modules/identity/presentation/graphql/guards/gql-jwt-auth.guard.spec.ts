import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GqlExecutionContext } from '@nestjs/graphql';

import { InvalidAccessTokenError } from '../../../application/errors/invalid-access-token.error.js';
import { GqlJwtAuthGuard } from './gql-jwt-auth.guard.js';

describe('GqlJwtAuthGuard', () => {
  const verifyAccessToken = vi.fn();
  const request = { headers: {} as { authorization?: string } };
  const gqlContext = { req: request };
  const executionContext = {} as never;
  let guard: GqlJwtAuthGuard;

  beforeEach(() => {
    verifyAccessToken.mockReset();
    request.headers = {};
    vi.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => gqlContext,
    } as never);
    guard = new GqlJwtAuthGuard({ verifyAccessToken } as never);
  });

  it('authenticates a valid Bearer token and attaches its subject', async () => {
    verifyAccessToken.mockResolvedValue({ sub: 'user-123' });
    request.headers.authorization = 'Bearer signed-token';
    await expect(guard.canActivate(executionContext)).resolves.toBe(true);
    expect(verifyAccessToken).toHaveBeenCalledWith('signed-token');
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
});
