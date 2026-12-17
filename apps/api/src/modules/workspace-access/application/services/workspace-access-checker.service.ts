import { Inject, Injectable } from '@nestjs/common';
import { WORKSPACE_MEMBERSHIP_REPOSITORY, type WorkspaceMembershipRepository } from '../ports/workspace-membership.repository.js';
import { WorkspaceAccessDeniedError } from '../errors/workspace-access-denied.error.js';
import { WorkspacePermission, roleHasPermission } from '../../domain/permissions/workspace-permission.js';

@Injectable()
export class WorkspaceAccessChecker {
  constructor(
    @Inject(WORKSPACE_MEMBERSHIP_REPOSITORY)
    private readonly memberships: WorkspaceMembershipRepository,
  ) {}

  async assertCan(userId: string, workspaceId: string, permission: WorkspacePermission): Promise<void> {
    const membership = await this.memberships.findActiveByWorkspaceAndUser(workspaceId, userId);
    if (!membership || !roleHasPermission(membership.role, permission)) {
      throw new WorkspaceAccessDeniedError();
    }
  }
}
