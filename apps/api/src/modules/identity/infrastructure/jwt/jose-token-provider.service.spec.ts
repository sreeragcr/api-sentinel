import { SignJWT } from 'jose';
import { describe, expect, it, beforeEach, afterEach } from 'vitest';

import { InvalidAccessTokenError } from '../../application/errors/invalid-access-token.error.js';
import { JoseTokenProviderService } from './jose-token-provider.service.js';

const secret = 'test-secret-012345678901234567890123';
const userId = '123e4567-e89b-12d3-a456-426614174000';

describe('JoseTokenProviderService', () => {
  const original = { ...process.env };
  beforeEach(() => {
    process.env.JWT_SECRET = secret;
    process.env.JWT_ISSUER = 'api-sentinel-test';
    process.env.JWT_AUDIENCE = 'api-sentinel-client';
    process.env.JWT_ACCESS_TOKEN_TTL = '900';
  });
  afterEach(() => { process.env = { ...original }; });

  it('signs and verifies an HS256 token with trusted claims', async () => {
    const provider = new JoseTokenProviderService();
    const token = await provider.signAccessToken(userId);
    expect(token.split('.')[0]).toBeTruthy();
    const claims = await provider.verifyAccessToken(token);
    expect(claims).toMatchObject({ sub: userId, iss: 'api-sentinel-test', aud: 'api-sentinel-client' });
    expect(claims.iat).toEqual(expect.any(Number));
    expect(claims.exp).toEqual(expect.any(Number));
  });

  it.each([
    ['expired', async (p: JoseTokenProviderService) => new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuer('api-sentinel-test').setAudience('api-sentinel-client').setIssuedAt(1).setExpirationTime(2).sign(new TextEncoder().encode(secret))],
    ['bad signature', async () => `${await new JoseTokenProviderService().signAccessToken(userId)}x`],
    ['malformed', async () => 'not-a-jwt'],
  ])('%s token is rejected', async (_, make) => {
    const provider = new JoseTokenProviderService();
    await expect(provider.verifyAccessToken(await make(provider))).rejects.toBeInstanceOf(InvalidAccessTokenError);
  });

  it('rejects wrong issuer, audience, and invalid subject', async () => {
    const provider = new JoseTokenProviderService();
    const key = new TextEncoder().encode(secret);
    for (const token of [
      await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuer('wrong').setAudience('api-sentinel-client').setExpirationTime('15m').sign(key),
      await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(userId).setIssuer('api-sentinel-test').setAudience('wrong').setExpirationTime('15m').sign(key),
      await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject('bad').setIssuer('api-sentinel-test').setAudience('api-sentinel-client').setExpirationTime('15m').sign(key),
    ]) await expect(provider.verifyAccessToken(token)).rejects.toBeInstanceOf(InvalidAccessTokenError);
  });

  it('fails fast for missing or invalid configuration', () => {
    delete process.env.JWT_SECRET;
    expect(() => new JoseTokenProviderService()).toThrow('Invalid JWT configuration');
    process.env.JWT_SECRET = 'short';
    expect(() => new JoseTokenProviderService()).toThrow('Invalid JWT configuration');
    process.env.JWT_SECRET = secret;
    process.env.JWT_ACCESS_TOKEN_TTL = '0';
    expect(() => new JoseTokenProviderService()).toThrow('Invalid JWT configuration');
  });
});
