import { WorkspaceMembership } from '../../domain/entities/workspace-membership.entity.js';

export const WORKSPACE_MEMBERSHIP_REPOSITORY = Symbol('WORKSPACE_MEMBERSHIP_REPOSITORY');

export interface WorkspaceMembershipRepository {
  save(membership: WorkspaceMembership): Promise<WorkspaceMembership>;
  update(membership: WorkspaceMembership): Promise<WorkspaceMembership>;
  findByWorkspaceAndUser(workspaceId: string, userId: string): Promise<WorkspaceMembership | null>;
  findActiveByWorkspaceAndUser(workspaceId: string, userId: string): Promise<WorkspaceMembership | null>;
  findByWorkspaceId(workspaceId: string): Promise<WorkspaceMembership[]>;
  findByUserId(userId: string): Promise<WorkspaceMembership[]>;
}
