// Workspace NestJS module.

import { Module } from '@nestjs/common';

import { PrismaModule } from '../../shared/infrastructure/database/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { USER_REPOSITORY } from '../identity/application/ports/user.repository.js';

import {
  WORKSPACE_REPOSITORY,
  WorkspaceRepository,
} from './application/ports/workspace.repository.js';

import { CreateWorkspaceUseCase } from './application/use-cases/create-workspace.use-case.js';

import { PrismaWorkspaceRepository } from './infrastructure/persistence/prisma-workspace.repository.js';

import { WorkspaceResolver } from './presentation/graphql/workspace.resolver.js';

@Module({
  imports: [PrismaModule, IdentityModule],
  providers: [
    WorkspaceResolver,
    {
      provide: WORKSPACE_REPOSITORY,
      useClass: PrismaWorkspaceRepository,
    },
    {
      provide: CreateWorkspaceUseCase,
      inject: [WORKSPACE_REPOSITORY, USER_REPOSITORY],
      useFactory: (repository: WorkspaceRepository, userRepository: import('../identity/application/ports/user.repository.js').UserRepository) =>
        new CreateWorkspaceUseCase(repository, userRepository),
    },
  ],
})
export class WorkspaceModule {}
