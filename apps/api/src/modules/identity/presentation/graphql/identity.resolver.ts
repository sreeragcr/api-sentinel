import { BadRequestException } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { GraphQLError } from 'graphql';

import { DuplicateUserEmailError } from '../../application/errors/duplicate-user-email.error.js';
import { InvalidCredentialsError } from '../../application/errors/invalid-credentials.error.js';
import { AuthenticateUserUseCase, type AuthenticationResult } from '../../application/use-cases/authenticate-user.use-case.js';
import {
  RegisterUserUseCase,
  type RegisteredUser,
} from '../../application/use-cases/register-user.use-case.js';
import { InvalidEmailError } from '../../domain/errors/invalid-email.error.js';
import { InvalidUserError } from '../../domain/errors/invalid-user.error.js';
import { UserNotFoundError } from '../../application/errors/user-not-found.error.js';
import { GetCurrentUserUseCase, type CurrentUserProfile } from '../../application/use-cases/get-current-user.use-case.js';
import { GqlJwtAuthGuard } from './guards/gql-jwt-auth.guard.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import type { AuthenticatedPrincipal } from './types/authenticated-principal.js';
import { RegisterUserInput } from './inputs/register-user.input.js';
import { RegisteredUserModel } from './models/registered-user.model.js';
import { LoginUserInput } from './inputs/login-user.input.js';
import { AuthenticationPayloadModel } from './models/authentication-payload.model.js';

@Resolver(() => RegisteredUserModel)
export class IdentityResolver {
  constructor(
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly authenticateUserUseCase: AuthenticateUserUseCase,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase,
  ) {}

  @Mutation(() => RegisteredUserModel, { name: 'registerUser' })
  async registerUser(
    @Args('input') input: RegisterUserInput,
  ): Promise<RegisteredUser> {
    try {
      return await this.registerUserUseCase.execute(input);
    } catch (error: unknown) {
      if (error instanceof DuplicateUserEmailError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'CONFLICT' },
        });
      }

      if (
        error instanceof InvalidEmailError ||
        error instanceof InvalidUserError
      ) {
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  @Mutation(() => AuthenticationPayloadModel, { name: 'login' })
  async login(
    @Args('input') input: LoginUserInput,
  ): Promise<AuthenticationResult> {
    try {
      return await this.authenticateUserUseCase.execute(input);
    } catch (error: unknown) {
      if (error instanceof InvalidCredentialsError) {
        throw new GraphQLError('Invalid email or password', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }
      throw error;
    }
  }

  @UseGuards(GqlJwtAuthGuard)
  @Query(() => RegisteredUserModel, { name: 'me' })
  async me(
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<CurrentUserProfile> {
    try {
      return await this.getCurrentUserUseCase.execute(principal.userId);
    } catch (error: unknown) {
      if (error instanceof UserNotFoundError || error instanceof InvalidCredentialsError) {
        throw new GraphQLError('Authentication required', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }
      throw error;
    }
  }
}
