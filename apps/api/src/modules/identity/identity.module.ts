import { Module } from '@nestjs/common';

import { PrismaModule } from '../../shared/infrastructure/database/prisma.module.js';

import {
  PASSWORD_HASHER,
} from './application/ports/password-hasher.port.js';
import {
  USER_REPOSITORY,
} from './application/ports/user.repository.js';
import { RegisterUserUseCase } from './application/use-cases/register-user.use-case.js';

import { Argon2PasswordHasherService } from './infrastructure/hashing/argon2-password-hasher.service.js';
import { PrismaUserRepository } from './infrastructure/persistence/prisma-user.repository.js';
import { IdentityResolver } from './presentation/graphql/identity.resolver.js';

@Module({
  imports: [PrismaModule],
  providers: [
    IdentityResolver,
    {
      provide: RegisterUserUseCase,
      inject: [USER_REPOSITORY, PASSWORD_HASHER],
      useFactory: (
        userRepository: import('./application/ports/user.repository.js').UserRepository,
        passwordHasher: import('./application/ports/password-hasher.port.js').PasswordHasher,
      ) => new RegisterUserUseCase(userRepository, passwordHasher),
    },
    PrismaUserRepository,
    Argon2PasswordHasherService,
    {
      provide: USER_REPOSITORY,
      useExisting: PrismaUserRepository,
    },
    {
      provide: PASSWORD_HASHER,
      useExisting: Argon2PasswordHasherService,
    },
  ],
  exports: [USER_REPOSITORY, PASSWORD_HASHER],
})
export class IdentityModule {}
