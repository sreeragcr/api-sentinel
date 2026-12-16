import { InvalidCredentialsError } from '../errors/invalid-credentials.error.js';
import { UserNotFoundError } from '../errors/user-not-found.error.js';
import type { UserRepository } from '../ports/user.repository.js';

export interface CurrentUserProfile {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class GetCurrentUserUseCase {
  constructor(private readonly userRepository: UserRepository) {}

  async execute(userId: string): Promise<CurrentUserProfile> {
    const user = await this.userRepository.findById(userId);
    if (!user || !user.isActive) {
      throw user ? new InvalidCredentialsError() : new UserNotFoundError(userId);
    }
    return {
      id: user.id,
      email: user.email.value,
      name: user.name,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
