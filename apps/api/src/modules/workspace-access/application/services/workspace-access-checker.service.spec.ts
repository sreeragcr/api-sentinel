import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceMembership, WorkspaceRole } from '../../domain/entities/workspace-membership.entity.js';
import { WorkspacePermission } from '../../domain/permissions/workspace-permission.js';
import { WorkspaceAccessDeniedError } from '../errors/workspace-access-denied.error.js';
import { WorkspaceAccessChecker } from './workspace-access-checker.service.js';
import type { WorkspaceMembershipRepository } from '../ports/workspace-membership.repository.js';

describe('WorkspaceAccessChecker', () => {
  const find = vi.fn();
  const membershipRepository: WorkspaceMembershipRepository = { save: vi.fn(), update: vi.fn(), findByWorkspaceAndUser: vi.fn(), findActiveByWorkspaceAndUser: find, findByWorkspaceId: vi.fn(), findByUserId: vi.fn() };
  const checker = new WorkspaceAccessChecker(membershipRepository);
  beforeEach(() => find.mockReset());
  const membership = (role: WorkspaceRole) => WorkspaceMembership.create({ workspaceId: 'w', userId: 'u', role });
  it('denies missing membership', async () => { find.mockResolvedValue(null); await expect(checker.assertCan('u', 'w', WorkspacePermission.VIEW_WORKSPACE)).rejects.toBeInstanceOf(WorkspaceAccessDeniedError); });
  it('allows OWNER all permissions', async () => { find.mockResolvedValue(membership(WorkspaceRole.OWNER)); for (const permission of Object.values(WorkspacePermission)) await expect(checker.assertCan('u', 'w', permission)).resolves.toBeUndefined(); });
  it('applies ADMIN policy', async () => { find.mockResolvedValue(membership(WorkspaceRole.ADMIN)); await expect(checker.assertCan('u', 'w', WorkspacePermission.MANAGE_PROJECTS)).resolves.toBeUndefined(); await expect(checker.assertCan('u', 'w', WorkspacePermission.CHANGE_MEMBER_ROLES)).rejects.toBeInstanceOf(WorkspaceAccessDeniedError); });
  it('applies MEMBER policy and queries every time', async () => { find.mockResolvedValue(membership(WorkspaceRole.MEMBER)); await expect(checker.assertCan('u', 'w', WorkspacePermission.EXECUTE_API_REQUEST)).resolves.toBeUndefined(); await expect(checker.assertCan('u', 'w', WorkspacePermission.MANAGE_CREDENTIALS)).rejects.toBeInstanceOf(WorkspaceAccessDeniedError); expect(find).toHaveBeenCalledTimes(2); });
  it('reflects role changes immediately', async () => { find.mockResolvedValueOnce(membership(WorkspaceRole.MEMBER)).mockResolvedValueOnce(membership(WorkspaceRole.ADMIN)); await expect(checker.assertCan('u', 'w', WorkspacePermission.MANAGE_PROJECTS)).rejects.toThrow(); await expect(checker.assertCan('u', 'w', WorkspacePermission.MANAGE_PROJECTS)).resolves.toBeUndefined(); });
  it('propagates repository errors', async () => { const error = new Error('database unavailable'); find.mockRejectedValueOnce(error); try { await checker.assertCan('u', 'w', WorkspacePermission.VIEW_WORKSPACE); throw new Error('expected rejection'); } catch (received) { expect(received).toBe(error); } });
});
