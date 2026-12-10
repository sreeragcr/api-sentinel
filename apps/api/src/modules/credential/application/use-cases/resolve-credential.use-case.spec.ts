
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Credential } from '../../domain/entities/credential.entity.js';
import { CredentialType } from '../../domain/enums/credential-type.enum.js';

import { CredentialNotFoundError } from '../errors/credential-not-found.error.js';
import { WorkspaceNotFoundError } from '../errors/workspace-not-found.error.js';
import { CredentialAuthenticationTypeMismatchError } from '../errors/credential-authentication-type-mismatch.error.js';

import type { CredentialRepository } from '../ports/credential.repository.js';
import type { CredentialEncryptionPort } from '../ports/credential-encryption.port.js';
import type { WorkspaceExistenceChecker } from '../ports/workspace-existence-checker.js';

import {
  ResolveCredentialUseCase,
  CredentialValueInvalidError,
} from './resolve-credential.use-case.js';

describe('ResolveCredentialUseCase', () => {
  const findById = vi.fn();
  const existsById = vi.fn();
  const decrypt = vi.fn();

  const credentialRepository = {
    findById,
  };

  const workspaceExistenceChecker = {
    existsById,
  };

  const encryption = {
    decrypt,
  };

  let useCase: ResolveCredentialUseCase;

  const input = {
    credentialId: 'credential-123',
    workspaceId: 'workspace-123',
    expectedType: CredentialType.BEARER,
  };

  const createCredential = (
    type: CredentialType = CredentialType.BEARER,
  ) =>
    Credential.create({
      id: 'credential-123',
      workspaceId: 'workspace-123',
      name: 'Production API',
      type,
      encryptedValue: 'encrypted-value',
    });

  beforeEach(() => {
    findById.mockReset();
    existsById.mockReset();
    decrypt.mockReset();

    existsById.mockResolvedValue(true);
    findById.mockResolvedValue(createCredential());

    decrypt.mockReturnValue(
      JSON.stringify({
        type: CredentialType.BEARER,
        token: 'test-bearer-token',
      }),
    );

    useCase = new ResolveCredentialUseCase(
      credentialRepository as unknown as CredentialRepository,
      encryption as unknown as CredentialEncryptionPort,
      workspaceExistenceChecker as unknown as WorkspaceExistenceChecker,
    );
  });

  it('resolves a Bearer credential successfully', async () => {
    const result = await useCase.execute(input);

    expect(result).toEqual({
      type: CredentialType.BEARER,
      token: 'test-bearer-token',
    });

    expect(existsById).toHaveBeenCalledWith('workspace-123');

    expect(findById).toHaveBeenCalledWith(
      'credential-123',
      'workspace-123',
    );

    expect(decrypt).toHaveBeenCalledWith('encrypted-value');
  });

  it('resolves a Basic authentication credential successfully', async () => {
    findById.mockResolvedValue(
      createCredential(CredentialType.BASIC),
    );

    decrypt.mockReturnValue(
      JSON.stringify({
        type: CredentialType.BASIC,
        username: 'test-user',
        password: 'test-password',
      }),
    );

    const result = await useCase.execute({
      ...input,
      expectedType: CredentialType.BASIC,
    });

    expect(result).toEqual({
      type: CredentialType.BASIC,
      username: 'test-user',
      password: 'test-password',
    });
  });

  it('resolves an API Key credential successfully', async () => {
    findById.mockResolvedValue(
      createCredential(CredentialType.API_KEY),
    );

    decrypt.mockReturnValue(
      JSON.stringify({
        type: CredentialType.API_KEY,
        value: 'test-api-key',
      }),
    );

    const result = await useCase.execute({
      ...input,
      expectedType: CredentialType.API_KEY,
    });

    expect(result).toEqual({
      type: CredentialType.API_KEY,
      value: 'test-api-key',
    });
  });

  it('rejects resolution when the workspace does not exist', async () => {
    existsById.mockResolvedValue(false);

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(WorkspaceNotFoundError);

    expect(findById).not.toHaveBeenCalled();
    expect(decrypt).not.toHaveBeenCalled();
  });

  it('rejects resolution when the credential does not exist', async () => {
    findById.mockResolvedValue(null);

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(CredentialNotFoundError);

    expect(decrypt).not.toHaveBeenCalled();
  });

  it('rejects credentials with a mismatched authentication type', async () => {
    findById.mockResolvedValue(
      createCredential(CredentialType.BASIC),
    );

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(
      CredentialAuthenticationTypeMismatchError,
    );

    expect(decrypt).not.toHaveBeenCalled();
  });

  it('rejects resolution when decryption fails', async () => {
    decrypt.mockImplementation(() => {
      throw new Error('Decryption failed');
    });

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(CredentialValueInvalidError);
  });

  it('rejects malformed decrypted JSON', async () => {
    decrypt.mockReturnValue('invalid-json');

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(CredentialValueInvalidError);
  });

  it('rejects decrypted values with an incorrect credential type', async () => {
    decrypt.mockReturnValue(
      JSON.stringify({
        type: CredentialType.BASIC,
        username: 'test-user',
        password: 'test-password',
      }),
    );

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(CredentialValueInvalidError);
  });

  it('rejects decrypted values with missing required properties', async () => {
    decrypt.mockReturnValue(
      JSON.stringify({
        type: CredentialType.BEARER,
      }),
    );

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(CredentialValueInvalidError);
  });

  it('rejects decrypted values with empty secrets', async () => {
    decrypt.mockReturnValue(
      JSON.stringify({
        type: CredentialType.BEARER,
        token: '',
      }),
    );

    await expect(
      useCase.execute(input),
    ).rejects.toBeInstanceOf(CredentialValueInvalidError);
  });

  it('propagates repository errors', async () => {
    const error = new Error('Database unavailable');

    findById.mockRejectedValue(error);

    await expect(
      useCase.execute(input),
    ).rejects.toBe(error);

    expect(decrypt).not.toHaveBeenCalled();
  });
});
