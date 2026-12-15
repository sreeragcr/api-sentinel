import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

import type { PasswordHasher } from '../../application/ports/password-hasher.port.js';

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
  hashLength: 32,
  saltLength: 16,
} as const;

@Injectable()
export class Argon2PasswordHasherService implements PasswordHasher {
  hash(plainText: string): Promise<string> {
    return argon2.hash(plainText, ARGON2_OPTIONS);
  }

  async verify(hash: string, plainText: string): Promise<boolean> {
    if (!/^\$argon2(?:id|i|d)(?:\$[^$]+){4}$/.test(hash)) {
      return false;
    }

    try {
      return await argon2.verify(hash, plainText);
    } catch (error: unknown) {
      if (this.isMalformedHashError(error)) {
        return false;
      }

      throw error;
    }
  }

  private isMalformedHashError(error: unknown): boolean {
    return (
      error instanceof Error &&
      /(?:invalid|malformed)(?: encoded)? hash|must contain a \$ as first char/i.test(
        error.message,
      )
    );
  }
}
