
import { Project } from '../../domain/entities/project.entity.js';

import { ProjectRepository } from '../ports/project.repository.js';

import { ProjectNotFoundError } from '../errors/project-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { isValidUuid } from '../../../../shared/domain/utils/uuid.util.js';
import { InvalidActorIdentityError } from '../errors/invalid-actor-identity.error.js';

interface DeleteProjectInput {
  projectId: string;
}

export class DeleteProjectUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository, private readonly accessChecker: WorkspaceAccessChecker,
  ) {}

  async execute(input: DeleteProjectInput & { userId: string }): Promise<Project> {
    if (!isValidUuid(input.userId)) throw new InvalidActorIdentityError();
    // Retrieve the existing project.
    const existingProject =
      await this.projectRepository.findById(input.projectId);

    if (!existingProject) {
      throw new ProjectNotFoundError(input.projectId);
    }
    await this.accessChecker.assertCan(input.userId, existingProject.workspaceId, WorkspacePermission.MANAGE_PROJECTS);

    // Avoid updating a project that is already deleted.
    if (existingProject.deletedAt !== null) {
      return existingProject;
    }

    // Apply the domain soft-delete operation.
    const deletedProject = existingProject.softDelete();

    // Persist the updated project.
    return this.projectRepository.update(deletedProject);
  }
}
