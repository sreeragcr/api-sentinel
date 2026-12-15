import { describe, expect, it, vi } from 'vitest';

import argon2 from 'argon2';

import { Argon2PasswordHasherService } from './argon2-password-hasher.service.js';

describe('Argon2PasswordHasherService', () => {
  const service = new Argon2PasswordHasherService();
  const password = 'correct horse battery staple';

  it('hashes a password using an Argon2id encoded hash', async () => {
    const hash = await service.hash(password);

    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toBe(password);
  });

  it('generates different hashes for the same password', async () => {
    const first = await service.hash(password);
    const second = await service.hash(password);

    expect(first).not.toBe(second);
  });

  it('verifies the correct password', async () => {
    const hash = await service.hash(password);

    await expect(service.verify(hash, password)).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await service.hash(password);

    await expect(service.verify(hash, 'wrong password')).resolves.toBe(false);
  });

  it('treats malformed hashes as failed verification', async () => {
    await expect(service.verify('malformed hash', password)).resolves.toBe(
      false,
    );
  });

  it('passes the explicit Argon2id configuration', async () => {
    const hash = vi.spyOn(argon2, 'hash');

    await service.hash(password);

    expect(hash).toHaveBeenCalledWith(
      password,
      expect.objectContaining({
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 1,
        hashLength: 32,
        saltLength: 16,
      }),
    );

    hash.mockRestore();
  });

  it('propagates unexpected hashing errors without sensitive values', async () => {
    const error = new Error('hashing infrastructure unavailable');
    const hash = vi.spyOn(argon2, 'hash').mockRejectedValueOnce(error);

    await expect(service.hash(password)).rejects.toBe(error);
    expect(error.message).not.toContain(password);

    hash.mockRestore();
  });

  it('propagates unexpected verification errors without sensitive values', async () => {
    const error = new Error('verification infrastructure unavailable');
    const verify = vi.spyOn(argon2, 'verify').mockRejectedValueOnce(error);

    const storedHash = '$argon2id$v=19$m=1,t=1,p=1$c2FsdA$hash';

    await expect(service.verify(storedHash, password)).rejects.toBe(error);
    expect(error.message).not.toContain(password);
    expect(error.message).not.toContain(storedHash);

    verify.mockRestore();
  });
});
