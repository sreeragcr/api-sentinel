
import {
  ProjectRepository,
  ProjectListResult,
} from '../ports/project.repository.js';

import {
  WorkspaceExistenceChecker,
} from '../ports/workspace-existence-checker.js';

import {
  WorkspaceNotFoundError,
} from '../errors/workspace-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { isValidUuid } from '../../../../shared/domain/utils/uuid.util.js';
import { InvalidActorIdentityError } from '../errors/invalid-actor-identity.error.js';

interface GetDeletedProjectsByWorkspaceInput {
  workspaceId: string;
  offset: number;
  limit: number;
  userId: string;
}

export class GetDeletedProjectsByWorkspaceUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly workspaceExistenceChecker: WorkspaceExistenceChecker,
    private readonly accessChecker: WorkspaceAccessChecker,
  ) {}

  async execute(
    input: GetDeletedProjectsByWorkspaceInput,
  ): Promise<ProjectListResult> {
    if (!isValidUuid(input.userId)) throw new InvalidActorIdentityError();
    await this.accessChecker.assertCan(input.userId, input.workspaceId, WorkspacePermission.VIEW_WORKSPACE);
    const workspaceExists =
      await this.workspaceExistenceChecker.existsById(
        input.workspaceId,
      );

    if (!workspaceExists) {
      throw new WorkspaceNotFoundError(input.workspaceId);
    }

    return this.projectRepository.findDeletedByWorkspaceId(
      input.workspaceId,
      {
        offset: input.offset,
        limit: input.limit,
      },
    );
  }
}
