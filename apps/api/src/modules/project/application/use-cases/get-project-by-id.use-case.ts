import { Project } from '../../domain/entities/project.entity.js';

import { ProjectRepository } from '../ports/project.repository.js';

import { ProjectNotFoundError } from '../errors/project-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { isValidUuid } from '../../../../shared/domain/utils/uuid.util.js';
import { InvalidActorIdentityError } from '../errors/invalid-actor-identity.error.js';

export class GetProjectByIdUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository, private readonly accessChecker: WorkspaceAccessChecker,
  ) {}

  async execute(projectId: string, userId: string): Promise<Project> {
    if (!isValidUuid(userId)) throw new InvalidActorIdentityError();
    const project = await this.projectRepository.findById(projectId);

    if (!project) {
      throw new ProjectNotFoundError(projectId);
    }
    await this.accessChecker.assertCan(userId, project.workspaceId, WorkspacePermission.VIEW_WORKSPACE);

    return project;
  }
}
