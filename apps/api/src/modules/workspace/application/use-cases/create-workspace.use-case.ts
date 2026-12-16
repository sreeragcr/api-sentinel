
import { randomUUID } from 'node:crypto';

import {
  Workspace,
  InvalidWorkspaceError,
} from '../../domain/entities/workspace.entity.js';

import { WorkspaceRepository } from '../ports/workspace.repository.js';

import { generateSlug } from '../../../../shared/domain/utils/slug.util.js';
import type { UserRepository } from '../../../identity/application/ports/user.repository.js';
import { InvalidCredentialsError } from '../../../identity/application/errors/invalid-credentials.error.js';
import { UserNotFoundError } from '../../../identity/application/errors/user-not-found.error.js';

interface CreateWorkspaceInput {
  name: string;
  description?: string;
}

export class CreateWorkspaceUseCase {
  constructor(
    private readonly workspaceRepository: WorkspaceRepository,
    private readonly userRepository: UserRepository,
  ) {}

  async execute(input: CreateWorkspaceInput & { ownerUserId: string }): Promise<Workspace> {
    const owner = await this.userRepository.findById(input.ownerUserId);
    if (!owner) throw new UserNotFoundError(input.ownerUserId);
    if (!owner.isActive) throw new InvalidCredentialsError();
    const slug = generateSlug(input.name);

    if (!slug) {
      throw new InvalidWorkspaceError(
        'Workspace name must contain letters or numbers',
      );
    }

    const workspace = Workspace.create({
      id: randomUUID(),
      name: input.name,
      slug,
      description: input.description,
    });

    return this.workspaceRepository.createWithOwner(workspace, input.ownerUserId);
  }
}
