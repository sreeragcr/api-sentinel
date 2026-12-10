export class CredentialAuthenticationTypeMismatchError extends Error {
  constructor() {
    super('Credential type does not match the configured authentication type');
    this.name = 'CredentialAuthenticationTypeMismatchError';
  }
}