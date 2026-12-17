
import { Module } from '@nestjs/common';

import { PrismaModule } from '../../shared/infrastructure/database/prisma.module.js';
import { WorkspaceAccessModule } from '../workspace-access/workspace-access.module.js';
import { WorkspaceAccessChecker } from '../workspace-access/application/services/workspace-access-checker.service.js';

import {
    PROJECT_REPOSITORY,
    type ProjectRepository,
} from './application/ports/project.repository.js';

import {
    WORKSPACE_EXISTENCE_CHECKER,
    type WorkspaceExistenceChecker,
} from './application/ports/workspace-existence-checker.js';

import { CreateProjectUseCase } from './application/use-cases/create-project.use-case.js';
import { UpdateProjectUseCase } from './application/use-cases/update-project.use-case.js';
import { DeleteProjectUseCase } from './application/use-cases/delete-project.use-case.js';
import { RestoreProjectUseCase } from './application/use-cases/restore-project.use-case.js';
import { GetProjectByIdUseCase } from './application/use-cases/get-project-by-id.use-case.js';
import { GetProjectsByWorkspaceUseCase } from './application/use-cases/get-projects-by-workspace.use-case.js';
import { GetDeletedProjectsByWorkspaceUseCase } from './application/use-cases/get-deleted-projects-by-workspace.use-case.js';
import { PermanentlyDeleteProjectUseCase } from './application/use-cases/permanently-delete-project.use-case.js';

import { PrismaProjectRepository } from './infrastructure/persistence/prisma-project.repository.js';
import { PrismaWorkspaceExistenceChecker } from './infrastructure/persistence/prisma-workspace-existence-checker.js';

import { ProjectResolver } from './presentation/graphql/project.resolver.js';

@Module({
    imports: [PrismaModule, WorkspaceAccessModule],
    providers: [
        ProjectResolver,

        {
            provide: PROJECT_REPOSITORY,
            useClass: PrismaProjectRepository,
        },
        {
            provide: WORKSPACE_EXISTENCE_CHECKER,
            useClass: PrismaWorkspaceExistenceChecker,
        },

        {
            provide: CreateProjectUseCase,
            inject: [
                PROJECT_REPOSITORY,
                WORKSPACE_EXISTENCE_CHECKER, WorkspaceAccessChecker,
            ],
            useFactory: (
                projectRepository: ProjectRepository,
                workspaceExistenceChecker: WorkspaceExistenceChecker,
                checker: WorkspaceAccessChecker,
            ) =>
                new CreateProjectUseCase(
                    projectRepository,
                    workspaceExistenceChecker,
                    checker,
                ),
        },
        {
            provide: UpdateProjectUseCase,
            inject: [PROJECT_REPOSITORY, WorkspaceAccessChecker],
            useFactory: (repository: ProjectRepository, checker: WorkspaceAccessChecker) => new UpdateProjectUseCase(repository, checker),
        },
        {
            provide: DeleteProjectUseCase,
            inject: [PROJECT_REPOSITORY, WorkspaceAccessChecker],
            useFactory: (repository: ProjectRepository, checker: WorkspaceAccessChecker) => new DeleteProjectUseCase(repository, checker),
        },
        {
            provide: PermanentlyDeleteProjectUseCase,
            inject: [PROJECT_REPOSITORY, WorkspaceAccessChecker],
            useFactory: (repository: ProjectRepository, checker: WorkspaceAccessChecker) => new PermanentlyDeleteProjectUseCase(repository, checker),
        },
        {
            provide: RestoreProjectUseCase,
            inject: [PROJECT_REPOSITORY, WorkspaceAccessChecker],
            useFactory: (repository: ProjectRepository, checker: WorkspaceAccessChecker) => new RestoreProjectUseCase(repository, checker),
        },
        {
            provide: GetProjectByIdUseCase,
            inject: [PROJECT_REPOSITORY, WorkspaceAccessChecker],
            useFactory: (repository: ProjectRepository, checker: WorkspaceAccessChecker) => new GetProjectByIdUseCase(repository, checker),
        },
        {
            provide: GetProjectsByWorkspaceUseCase,
            inject: [
                PROJECT_REPOSITORY,
                WORKSPACE_EXISTENCE_CHECKER,
                WorkspaceAccessChecker,
            ],
            useFactory: (
                repository: ProjectRepository,
                workspaceChecker: WorkspaceExistenceChecker,
                checker: WorkspaceAccessChecker,
            ) =>
                new GetProjectsByWorkspaceUseCase(
                    repository,
                    workspaceChecker,
                    checker,
                ),
        },
        {
            provide: GetDeletedProjectsByWorkspaceUseCase,
            inject: [
                PROJECT_REPOSITORY,
                WORKSPACE_EXISTENCE_CHECKER,
                WorkspaceAccessChecker,
            ],
            useFactory: (
                repository: ProjectRepository,
                workspaceChecker: WorkspaceExistenceChecker,
                checker: WorkspaceAccessChecker,
            ) =>
                new GetDeletedProjectsByWorkspaceUseCase(
                    repository,
                    workspaceChecker,
                    checker,
                ),
        },
    ],
    exports: [
        CreateProjectUseCase,
        PROJECT_REPOSITORY,
    ],
})
export class ProjectModule { }
