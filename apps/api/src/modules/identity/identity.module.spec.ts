import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TOKEN_PROVIDER } from './application/ports/token-provider.port.js';
import { PASSWORD_HASHER } from './application/ports/password-hasher.port.js';
import { USER_REPOSITORY } from './application/ports/user.repository.js';
import { JoseTokenProviderService } from './infrastructure/jwt/jose-token-provider.service.js';
import { IdentityModule } from './identity.module.js';
import { AuthenticateUserUseCase } from './application/use-cases/authenticate-user.use-case.js';
import { GqlJwtAuthGuard } from './presentation/graphql/guards/gql-jwt-auth.guard.js';

describe('IdentityModule', () => {
  const original = { ...process.env };
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret-012345678901234567890123';
    process.env.JWT_ISSUER = 'api-sentinel-test';
    process.env.JWT_AUDIENCE = 'api-sentinel-client';
    process.env.JWT_ACCESS_TOKEN_TTL = '900';
    process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
  });
  afterEach(() => { process.env = { ...original }; });

  it('resolves application tokens to the expected providers', async () => {
    const module = await Test.createTestingModule({ imports: [IdentityModule] }).compile();
    const tokenProvider = module.get(TOKEN_PROVIDER);
    expect(tokenProvider).toBeInstanceOf(JoseTokenProviderService);
    expect(module.get(USER_REPOSITORY)).toBeDefined();
    expect(module.get(PASSWORD_HASHER)).toBeDefined();
    expect(module.get(AuthenticateUserUseCase)).toBeInstanceOf(AuthenticateUserUseCase);
    expect(module.get(GqlJwtAuthGuard)).toBeInstanceOf(GqlJwtAuthGuard);
    const token = await tokenProvider.signAccessToken('123e4567-e89b-12d3-a456-426614174000');
    expect((await tokenProvider.verifyAccessToken(token)).sub).toBe('123e4567-e89b-12d3-a456-426614174000');
    await module.close();
  });

  it('fails module compilation when JWT configuration is invalid', async () => {
    delete process.env.JWT_SECRET;
    await expect(Test.createTestingModule({ imports: [IdentityModule] }).compile()).rejects.toThrow('Invalid JWT configuration');
  });
});
