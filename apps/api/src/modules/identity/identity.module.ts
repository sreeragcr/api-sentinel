import { Module } from '@nestjs/common';

import { PrismaModule } from '../../shared/infrastructure/database/prisma.module.js';

import {
  PASSWORD_HASHER,
} from './application/ports/password-hasher.port.js';
import {
  USER_REPOSITORY,
} from './application/ports/user.repository.js';
import { TOKEN_PROVIDER } from './application/ports/token-provider.port.js';
import { RegisterUserUseCase } from './application/use-cases/register-user.use-case.js';
import { LoginUserUseCase } from './application/use-cases/login-user.use-case.js';
import { AuthenticateUserUseCase } from './application/use-cases/authenticate-user.use-case.js';
import { GetCurrentUserUseCase } from './application/use-cases/get-current-user.use-case.js';

import { Argon2PasswordHasherService } from './infrastructure/hashing/argon2-password-hasher.service.js';
import { PrismaUserRepository } from './infrastructure/persistence/prisma-user.repository.js';
import { JoseTokenProviderService } from './infrastructure/jwt/jose-token-provider.service.js';
import { IdentityResolver } from './presentation/graphql/identity.resolver.js';
import { GqlJwtAuthGuard } from './presentation/graphql/guards/gql-jwt-auth.guard.js';

@Module({
  imports: [PrismaModule],
  providers: [
    IdentityResolver,
    GqlJwtAuthGuard,
    {
      provide: RegisterUserUseCase,
      inject: [USER_REPOSITORY, PASSWORD_HASHER],
      useFactory: (
        userRepository: import('./application/ports/user.repository.js').UserRepository,
        passwordHasher: import('./application/ports/password-hasher.port.js').PasswordHasher,
      ) => new RegisterUserUseCase(userRepository, passwordHasher),
    },
    {
      provide: LoginUserUseCase,
      inject: [USER_REPOSITORY, PASSWORD_HASHER],
      useFactory: (
        userRepository: import('./application/ports/user.repository.js').UserRepository,
        passwordHasher: import('./application/ports/password-hasher.port.js').PasswordHasher,
      ) => new LoginUserUseCase(userRepository, passwordHasher),
    },
    {
      provide: AuthenticateUserUseCase,
      inject: [LoginUserUseCase, TOKEN_PROVIDER],
      useFactory: (
        loginUser: LoginUserUseCase,
        tokenProvider: import('./application/ports/token-provider.port.js').TokenProvider,
      ) => new AuthenticateUserUseCase(loginUser, tokenProvider),
    },
    {
      provide: GetCurrentUserUseCase,
      inject: [USER_REPOSITORY],
      useFactory: (
        userRepository: import('./application/ports/user.repository.js').UserRepository,
      ) => new GetCurrentUserUseCase(userRepository),
    },
    PrismaUserRepository,
    Argon2PasswordHasherService,
    JoseTokenProviderService,
    {
      provide: USER_REPOSITORY,
      useExisting: PrismaUserRepository,
    },
    {
      provide: PASSWORD_HASHER,
      useExisting: Argon2PasswordHasherService,
    },
    {
      provide: TOKEN_PROVIDER,
      useExisting: JoseTokenProviderService,
    },
  ],
  exports: [USER_REPOSITORY, PASSWORD_HASHER, TOKEN_PROVIDER, AuthenticateUserUseCase, GetCurrentUserUseCase, GqlJwtAuthGuard],
})
export class IdentityModule {}
