// Workspace GraphQL resolver.

import { BadRequestException, UseGuards } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';

import { CreateWorkspaceUseCase } from '../../application/use-cases/create-workspace.use-case.js';

import { WorkspaceSlugAlreadyExistsError } from '../../application/errors/workspace-slug-already-exists.error.js';

import { InvalidWorkspaceError } from '../../domain/entities/workspace.entity.js';

import { CreateWorkspaceInput } from './inputs/create-workspace.input.js';

import { WorkspaceModel } from './models/workspace.model.js';
import { CurrentUser } from '../../../identity/presentation/graphql/decorators/current-user.decorator.js';
import type { AuthenticatedPrincipal } from '../../../identity/presentation/graphql/types/authenticated-principal.js';
import { GqlJwtAuthGuard } from '../../../identity/presentation/graphql/guards/gql-jwt-auth.guard.js';

import { GraphQLError } from 'graphql';

@Resolver(() => WorkspaceModel)
export class WorkspaceResolver {
  constructor(
    private readonly createWorkspaceUseCase: CreateWorkspaceUseCase,
  ) {}

  @UseGuards(GqlJwtAuthGuard)
  @Mutation(() => WorkspaceModel)
  async createWorkspace(
    @Args('input') input: CreateWorkspaceInput,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<WorkspaceModel> {
    try {
      return await this.createWorkspaceUseCase.execute({ ...input, ownerUserId: principal.userId });
    } catch (error: unknown) {
      if (error instanceof WorkspaceSlugAlreadyExistsError) {
        throw new GraphQLError(error.message, {
          extensions: {
            code: 'CONFLICT',
          },
        });
      }

      if (error instanceof InvalidWorkspaceError) {
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }
}
