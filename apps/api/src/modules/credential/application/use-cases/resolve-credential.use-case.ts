
import { CredentialNotFoundError } from '../errors/credential-not-found.error.js';
import { WorkspaceNotFoundError } from '../errors/workspace-not-found.error.js';
import { CredentialAuthenticationTypeMismatchError } from '../errors/credential-authentication-type-mismatch.error.js';

import type { CredentialRepository } from '../ports/credential.repository.js';
import type { CredentialEncryptionPort } from '../ports/credential-encryption.port.js';
import type { WorkspaceExistenceChecker } from '../ports/workspace-existence-checker.js';

import { CredentialType } from '../../domain/enums/credential-type.enum.js';
import type { CredentialValue } from '../../domain/types/credential-value.type.js';

export class CredentialValueInvalidError extends Error {
  constructor() {
    super('Stored credential value is invalid');
    this.name = 'CredentialValueInvalidError';
  }
}

export interface ResolveCredentialInput {
  credentialId: string;
  workspaceId: string;
  expectedType: CredentialType;
}

export class ResolveCredentialUseCase {
  constructor(
    private readonly credentialRepository: CredentialRepository,
    private readonly encryption: CredentialEncryptionPort,
    private readonly workspaceExistenceChecker: WorkspaceExistenceChecker,
  ) {}

  async execute(input: ResolveCredentialInput): Promise<CredentialValue> {
    const workspaceExists =
      await this.workspaceExistenceChecker.existsById(input.workspaceId);

    if (!workspaceExists) {
      throw new WorkspaceNotFoundError(input.workspaceId);
    }

    const credential = await this.credentialRepository.findById(
      input.credentialId,
      input.workspaceId,
    );

    if (!credential) {
      throw new CredentialNotFoundError(input.credentialId);
    }

    if (credential.type !== input.expectedType) {
      throw new CredentialAuthenticationTypeMismatchError();
    }

    let decryptedValue: string;

    try {
      decryptedValue = this.encryption.decrypt(credential.encryptedValue);
    } catch {
      throw new CredentialValueInvalidError();
    }

    let parsedValue: unknown;

    try {
      parsedValue = JSON.parse(decryptedValue);
    } catch {
      throw new CredentialValueInvalidError();
    }

    if (!this.isValidCredentialValue(parsedValue, input.expectedType)) {
      throw new CredentialValueInvalidError();
    }

    return parsedValue;
  }

  private isValidCredentialValue(
    value: unknown,
    expectedType: CredentialType,
  ): value is CredentialValue {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return false;
    }

    const candidate = value as Record<string, unknown>;

    switch (expectedType) {
      case CredentialType.BEARER:
        return (
          candidate.type === CredentialType.BEARER &&
          typeof candidate.token === 'string' &&
          candidate.token.length > 0
        );

      case CredentialType.BASIC:
        return (
          candidate.type === CredentialType.BASIC &&
          typeof candidate.username === 'string' &&
          candidate.username.length > 0 &&
          typeof candidate.password === 'string' &&
          candidate.password.length > 0
        );

      case CredentialType.API_KEY:
        return (
          candidate.type === CredentialType.API_KEY &&
          typeof candidate.value === 'string' &&
          candidate.value.length > 0
        );

      default:
        return false;
    }
  }
}
