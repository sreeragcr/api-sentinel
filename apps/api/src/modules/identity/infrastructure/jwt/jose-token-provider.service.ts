import { Injectable } from '@nestjs/common';
import { SignJWT, jwtVerify, type JWTPayload } from 'jose';

import type {
  AccessTokenClaims,
  TokenProvider,
} from '../../application/ports/token-provider.port.js';
import { InvalidAccessTokenError } from '../../application/errors/invalid-access-token.error.js';

const ALGORITHM = 'HS256';
const DEFAULT_TTL_SECONDS = 15 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class JoseTokenProviderService implements TokenProvider {
  private readonly key: Uint8Array;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly ttlSeconds: number;

  constructor() {
    const secret = process.env.JWT_SECRET;
    const issuer = process.env.JWT_ISSUER;
    const audience = process.env.JWT_AUDIENCE;
    const ttl = process.env.JWT_ACCESS_TOKEN_TTL ?? String(DEFAULT_TTL_SECONDS);
    if (!secret || Buffer.byteLength(secret, 'utf8') < 32 || !issuer || !audience) {
      throw new Error('Invalid JWT configuration');
    }
    const parsedTtl = Number(ttl);
    if (!Number.isSafeInteger(parsedTtl) || parsedTtl <= 0) {
      throw new Error('Invalid JWT configuration');
    }
    this.key = new TextEncoder().encode(secret);
    this.issuer = issuer;
    this.audience = audience;
    this.ttlSeconds = parsedTtl;
  }

  async signAccessToken(userId: string): Promise<string> {
    if (!UUID.test(userId)) throw new Error('Invalid user ID');
    return new SignJWT({})
      .setProtectedHeader({ alg: ALGORITHM, typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(this.issuer)
      .setAudience(this.audience)
      .setIssuedAt()
      .setExpirationTime(`${this.ttlSeconds}s`)
      .sign(this.key);
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: [ALGORITHM], issuer: this.issuer, audience: this.audience,
      });
      if (!this.validPayload(payload)) throw new InvalidAccessTokenError();
      return { sub: payload.sub, iss: payload.iss as string, aud: payload.aud as string, iat: payload.iat as number, exp: payload.exp as number };
    } catch (error) {
      if (error instanceof InvalidAccessTokenError || this.isJoseValidationError(error)) {
        throw new InvalidAccessTokenError();
      }
      throw error;
    }
  }

  private isJoseValidationError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error;
  }

  private validPayload(payload: JWTPayload): payload is JWTPayload & { sub: string; iss: string; aud: string; iat: number; exp: number } {
    return typeof payload.sub === 'string' && UUID.test(payload.sub) && typeof payload.iss === 'string' && typeof payload.aud === 'string' && typeof payload.iat === 'number' && typeof payload.exp === 'number';
  }
}
