import { BadRequestException } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';

import { DuplicateUserEmailError } from '../../application/errors/duplicate-user-email.error.js';
import {
  RegisterUserUseCase,
  type RegisteredUser,
} from '../../application/use-cases/register-user.use-case.js';
import { InvalidEmailError } from '../../domain/errors/invalid-email.error.js';
import { InvalidUserError } from '../../domain/errors/invalid-user.error.js';
import { RegisterUserInput } from './inputs/register-user.input.js';
import { RegisteredUserModel } from './models/registered-user.model.js';

@Resolver(() => RegisteredUserModel)
export class IdentityResolver {
  constructor(
    private readonly registerUserUseCase: RegisterUserUseCase,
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
}
