export class InvalidActorIdentityError extends Error {
  constructor() {
    super('Authenticated actor is required');
    this.name = 'InvalidActorIdentityError';
  }
}
