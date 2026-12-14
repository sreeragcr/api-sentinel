export class UserNotFoundError extends Error {
  constructor(public readonly userId: string) {
    super(`User "${userId}" was not found`);
    this.name = 'UserNotFoundError';
  }
}
