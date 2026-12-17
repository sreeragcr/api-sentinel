
import { BadRequestException, UseGuards } from '@nestjs/common';

import {
  Args,
  ID,
  Mutation,
  Query,
  Resolver,
} from '@nestjs/graphql';

import { GraphQLError } from 'graphql';

import { CreateProjectUseCase } from '../../application/use-cases/create-project.use-case.js';
import { GetProjectByIdUseCase } from '../../application/use-cases/get-project-by-id.use-case.js';
import { GetProjectsByWorkspaceUseCase } from '../../application/use-cases/get-projects-by-workspace.use-case.js';
import { GetDeletedProjectsByWorkspaceUseCase } from '../../application/use-cases/get-deleted-projects-by-workspace.use-case.js';
import { UpdateProjectUseCase } from '../../application/use-cases/update-project.use-case.js';
import { DeleteProjectUseCase } from '../../application/use-cases/delete-project.use-case.js';
import { RestoreProjectUseCase } from '../../application/use-cases/restore-project.use-case.js';
import { PermanentlyDeleteProjectUseCase } from '../../application/use-cases/permanently-delete-project.use-case.js';


import { ProjectSlugAlreadyExistsError } from '../../application/errors/project-slug-already-exists.error.js';
import { ProjectNotFoundError } from '../../application/errors/project-not-found.error.js';
import { WorkspaceNotFoundError } from '../../application/errors/workspace-not-found.error.js';
import { ProjectNotInTrashError } from '../../application/errors/project-not-in-trash.error.js';
import { WorkspaceAccessDeniedError } from '../../../workspace-access/application/errors/workspace-access-denied.error.js';

import { InvalidProjectError } from '../../domain/entities/project.entity.js';

import { CreateProjectInput } from './inputs/create-project.input.js';
import { GetProjectsByWorkspaceInput } from './inputs/get-projects-by-workspace.input.js';
import { UpdateProjectInput } from './inputs/update-project.input.js';

import { ProjectModel } from './models/project.model.js';
import { ProjectListModel } from './models/project-list.model.js';
import { CurrentUser } from '../../../identity/presentation/graphql/decorators/current-user.decorator.js';
import type { AuthenticatedPrincipal } from '../../../identity/presentation/graphql/types/authenticated-principal.js';
import { GqlJwtAuthGuard } from '../../../identity/presentation/graphql/guards/gql-jwt-auth.guard.js';

@Resolver(() => ProjectModel)
export class ProjectResolver {
  constructor(
    private readonly createProjectUseCase: CreateProjectUseCase,
    private readonly getProjectByIdUseCase: GetProjectByIdUseCase,
    private readonly getProjectsByWorkspaceUseCase: GetProjectsByWorkspaceUseCase,
    private readonly updateProjectUseCase: UpdateProjectUseCase,
    private readonly deleteProjectUseCase: DeleteProjectUseCase,
    private readonly restoreProjectUseCase: RestoreProjectUseCase,
    private readonly getDeletedProjectsByWorkspaceUseCase: GetDeletedProjectsByWorkspaceUseCase,
    private readonly permanentlyDeleteProjectUseCase: PermanentlyDeleteProjectUseCase,
  ) { }

  @Mutation(() => ProjectModel)
  @UseGuards(GqlJwtAuthGuard)
  async createProject(
    @Args('input') input: CreateProjectInput,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ProjectModel> {
    try {
      return await this.createProjectUseCase.execute({ ...input, userId: principal.userId });
    } catch (error: unknown) {
      if (error instanceof ProjectSlugAlreadyExistsError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'CONFLICT' },
        });
      }

      if (error instanceof WorkspaceNotFoundError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      if (error instanceof InvalidProjectError) {
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  @Mutation(() => ProjectModel)
  @UseGuards(GqlJwtAuthGuard)
  async updateProject(
    @Args('input') input: UpdateProjectInput,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ProjectModel> {
    try {
      return await this.updateProjectUseCase.execute({ ...input, userId: principal.userId });
    } catch (error: unknown) {
      if (error instanceof ProjectSlugAlreadyExistsError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'CONFLICT' },
        });
      }

      if (error instanceof ProjectNotFoundError || error instanceof WorkspaceAccessDeniedError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      if (error instanceof InvalidProjectError) {
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  @Mutation(() => ProjectModel)
  @UseGuards(GqlJwtAuthGuard)
  async deleteProject(
    @Args('projectId', { type: () => ID }) projectId: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ProjectModel> {
    try {
      return await this.deleteProjectUseCase.execute({ projectId, userId: principal.userId });
    } catch (error: unknown) {
      if (error instanceof ProjectNotFoundError || error instanceof WorkspaceAccessDeniedError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      throw error;
    }
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlJwtAuthGuard)
  async permanentlyDeleteProject(
    @Args('projectId', { type: () => ID }) projectId: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<boolean> {
    try {
      await this.permanentlyDeleteProjectUseCase.execute({ projectId, userId: principal.userId });

      return true;
    } catch (error: unknown) {
      if (error instanceof ProjectNotFoundError || error instanceof WorkspaceAccessDeniedError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      if (error instanceof ProjectNotInTrashError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'BAD_REQUEST' },
        });
      }

      throw error;
    }
  }

  @Mutation(() => ProjectModel)
  @UseGuards(GqlJwtAuthGuard)
  async restoreProject(
    @Args('projectId', { type: () => ID }) projectId: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ProjectModel> {
    try {
      return await this.restoreProjectUseCase.execute({ projectId, userId: principal.userId });
    } catch (error: unknown) {
      if (error instanceof ProjectNotFoundError || error instanceof WorkspaceAccessDeniedError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      throw error;
    }
  }

  @Query(() => ProjectModel, { name: 'project' })
  @UseGuards(GqlJwtAuthGuard)
  async getProject(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ProjectModel> {
    try {
      return await this.getProjectByIdUseCase.execute(id, principal.userId);
    } catch (error: unknown) {
      if (error instanceof ProjectNotFoundError || error instanceof WorkspaceAccessDeniedError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      throw error;
    }
  }

  @Query(() => ProjectListModel, { name: 'projectsByWorkspace' })
  @UseGuards(GqlJwtAuthGuard)
  async getProjectsByWorkspace(
    @Args('input') input: GetProjectsByWorkspaceInput,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ProjectListModel> {
    try {
      return await this.getProjectsByWorkspaceUseCase.execute({ ...input, userId: principal.userId });
    } catch (error: unknown) {
      if (error instanceof WorkspaceNotFoundError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      throw error;
    }
  }

  @Query(() => ProjectListModel, {
    name: 'deletedProjectsByWorkspace',
  })
  @UseGuards(GqlJwtAuthGuard)
  async getDeletedProjectsByWorkspace(
    @Args('input') input: GetProjectsByWorkspaceInput,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ProjectListModel> {
    try {
      return await this.getDeletedProjectsByWorkspaceUseCase.execute({ ...input, userId: principal.userId });
    } catch (error: unknown) {
      if (error instanceof WorkspaceNotFoundError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      throw error;
    }
  }
}
