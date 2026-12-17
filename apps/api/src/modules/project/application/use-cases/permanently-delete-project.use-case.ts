import { ProjectRepository } from '../ports/project.repository.js';

import { ProjectNotFoundError } from '../errors/project-not-found.error.js';

import { ProjectNotInTrashError } from '../errors/project-not-in-trash.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { isValidUuid } from '../../../../shared/domain/utils/uuid.util.js';
import { InvalidActorIdentityError } from '../errors/invalid-actor-identity.error.js';

interface PermanentlyDeleteProjectInput {
  projectId: string;
}

export class PermanentlyDeleteProjectUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository, private readonly accessChecker: WorkspaceAccessChecker,
  ) {}

  async execute(input: PermanentlyDeleteProjectInput & { userId: string }): Promise<void> {
    if (!isValidUuid(input.userId)) throw new InvalidActorIdentityError();
    const existingProject =
      await this.projectRepository.findById(input.projectId);

    if (!existingProject) {
      throw new ProjectNotFoundError(input.projectId);
    }
    await this.accessChecker.assertCan(input.userId, existingProject.workspaceId, WorkspacePermission.MANAGE_PROJECTS);

    if (existingProject.deletedAt === null) {
      throw new ProjectNotInTrashError(input.projectId);
    }

    await this.projectRepository.deleteById(input.projectId);
  }
}
