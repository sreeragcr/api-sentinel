import { describe, expect, it } from 'vitest';
import { InvalidWorkspaceMembershipError, WorkspaceMembership, WorkspaceRole } from './workspace-membership.entity.js';

describe('WorkspaceMembership', () => {
  const props = { workspaceId: 'workspace-1', userId: 'user-1', role: WorkspaceRole.MEMBER };
  it('creates valid memberships', () => expect(WorkspaceMembership.create(props)).toMatchObject(props));
  it.each([{ workspaceId: '', userId: 'u' }, { workspaceId: 'w', userId: '' }])('rejects missing identifiers', (input) => {
    expect(() => WorkspaceMembership.create({ ...props, ...input })).toThrow(InvalidWorkspaceMembershipError);
  });
  it('rejects invalid roles', () => expect(() => WorkspaceMembership.create({ ...props, role: 'INVALID' as WorkspaceRole })).toThrow(InvalidWorkspaceMembershipError));
  it('reconstitutes persisted values', () => {
    const createdAt = new Date('2026-01-01'); const updatedAt = new Date('2026-01-02');
    const membership = WorkspaceMembership.reconstitute({ ...props, createdAt, updatedAt });
    expect(membership.createdAt).toEqual(createdAt); expect(membership.updatedAt).toEqual(updatedAt);
    createdAt.setFullYear(2030); expect(membership.createdAt.getFullYear()).toBe(2026);
  });
  it('defensively copies dates and preserves identity on role changes', () => {
    const membership = WorkspaceMembership.create(props); const date = membership.createdAt;
    date.setFullYear(2030); expect(membership.createdAt.getFullYear()).not.toBe(2030);
    const changed = membership.changeRole(WorkspaceRole.ADMIN);
    expect(changed).not.toBe(membership); expect(changed.workspaceId).toBe(membership.workspaceId); expect(changed.createdAt).toEqual(membership.createdAt);
    expect(membership.changeRole(WorkspaceRole.MEMBER)).toBe(membership);
  });
});
