import { Project } from '../../domain/entities/project.entity.js';
import { ProjectRepository } from '../ports/project.repository.js';
import { ProjectNotFoundError } from '../errors/project-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { isValidUuid } from '../../../../shared/domain/utils/uuid.util.js';
import { InvalidActorIdentityError } from '../errors/invalid-actor-identity.error.js';

interface RestoreProjectInput {
  projectId: string;
}

export class RestoreProjectUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository, private readonly accessChecker: WorkspaceAccessChecker,
  ) {}

  async execute(input: RestoreProjectInput & { userId: string }): Promise<Project> {
    if (!isValidUuid(input.userId)) throw new InvalidActorIdentityError();
    const existingProject =
      await this.projectRepository.findById(input.projectId);

    if (!existingProject) {
      throw new ProjectNotFoundError(input.projectId);
    }
    await this.accessChecker.assertCan(input.userId, existingProject.workspaceId, WorkspacePermission.MANAGE_PROJECTS);

    // Already active: no database update required.
    if (existingProject.deletedAt === null) {
      return existingProject;
    }

    const restoredProject = existingProject.restore();

    return this.projectRepository.update(restoredProject);
  }
}
