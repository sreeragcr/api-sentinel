import { randomUUID } from 'node:crypto';

import { DuplicateUserEmailError } from '../errors/duplicate-user-email.error.js';
import type { PasswordHasher } from '../ports/password-hasher.port.js';
import type { UserRepository } from '../ports/user.repository.js';
import { User } from '../../domain/entities/user.entity.js';
import { Email } from '../../domain/value-objects/email.value-object.js';

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

export interface RegisteredUser {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class RegisterUserUseCase {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(input: RegisterUserInput): Promise<RegisteredUser> {
    const email = Email.create(input.email);
    const existing = await this.userRepository.findByEmail(email.value);

    if (existing) {
      throw new DuplicateUserEmailError(email.value);
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = User.create({
      id: randomUUID(),
      email,
      name: input.name,
      passwordHash,
    });
    const savedUser = await this.userRepository.save(user);

    return {
      id: savedUser.id,
      email: savedUser.email.value,
      name: savedUser.name,
      isActive: savedUser.isActive,
      createdAt: savedUser.createdAt,
      updatedAt: savedUser.updatedAt,
    };
  }
}
