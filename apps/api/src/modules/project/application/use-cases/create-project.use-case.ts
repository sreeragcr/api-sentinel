
import { randomUUID } from 'node:crypto';

import {
  Project,
  InvalidProjectError,
} from '../../domain/entities/project.entity.js';

import { ProjectRepository } from '../ports/project.repository.js';

import {
  WorkspaceExistenceChecker,
} from '../ports/workspace-existence-checker.js';

import {
  WorkspaceNotFoundError,
} from '../errors/workspace-not-found.error.js';

import { generateSlug } from '../../../../shared/domain/utils/slug.util.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { isValidUuid } from '../../../../shared/domain/utils/uuid.util.js';
import { InvalidActorIdentityError } from '../errors/invalid-actor-identity.error.js';

export interface CreateProjectInput {
  workspaceId: string;
  name: string;
  description?: string;
  userId: string;
}

export class CreateProjectUseCase {
  constructor(
    private readonly projectRepository: ProjectRepository,
    private readonly workspaceExistenceChecker: WorkspaceExistenceChecker,
    private readonly accessChecker: WorkspaceAccessChecker,
  ) {}

  async execute(input: CreateProjectInput): Promise<Project> {
    if (!isValidUuid(input.userId)) throw new InvalidActorIdentityError();
    await this.accessChecker.assertCan(input.userId, input.workspaceId, WorkspacePermission.MANAGE_PROJECTS);
    const slug = generateSlug(input.name);

    if (!slug) {
      throw new InvalidProjectError(
        'Project name must contain letters or numbers',
      );
    }

    const project = Project.create({
      id: randomUUID(),
      workspaceId: input.workspaceId,
      name: input.name,
      slug,
      description: input.description,
    });

    const workspaceExists =
      await this.workspaceExistenceChecker.existsById(
        project.workspaceId,
      );

    if (!workspaceExists) {
      throw new WorkspaceNotFoundError(project.workspaceId);
    }

    return this.projectRepository.save(project);
  }
}
