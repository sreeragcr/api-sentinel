import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaWorkspaceMembershipRepository } from './prisma-workspace-membership.repository.js';
import { WorkspaceMembership, WorkspaceRole } from '../../domain/entities/workspace-membership.entity.js';

describe('PrismaWorkspaceMembershipRepository', () => {
  const create = vi.fn(); const update = vi.fn(); const findUnique = vi.fn(); const findMany = vi.fn();
  const prisma = { workspaceMembership: { create, update, findUnique, findMany } } as never;
  const membership = () => WorkspaceMembership.create({ workspaceId: 'w-1', userId: 'u-1', role: WorkspaceRole.MEMBER });
  let repository: PrismaWorkspaceMembershipRepository;
  beforeEach(() => { vi.clearAllMocks(); repository = new PrismaWorkspaceMembershipRepository(prisma); });
  const record = (m = membership()) => ({ workspaceId: m.workspaceId, userId: m.userId, role: m.role, createdAt: m.createdAt, updatedAt: m.updatedAt });

  it('saves and maps a membership', async () => {
    create.mockResolvedValue(record());
    const result = await repository.save(membership());
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ workspaceId: 'w-1', userId: 'u-1', role: WorkspaceRole.MEMBER }) });
    expect(result).toBeInstanceOf(WorkspaceMembership);
  });
  it('updates role using the composite key', async () => {
    const changed = membership().changeRole(WorkspaceRole.ADMIN); update.mockResolvedValue(record(changed));
    await repository.update(changed);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { workspaceId_userId: { workspaceId: 'w-1', userId: 'u-1' } }, data: expect.objectContaining({ role: WorkspaceRole.ADMIN }) }));
  });
  it('finds by composite key and returns null when missing', async () => {
    findUnique.mockResolvedValueOnce(record()).mockResolvedValueOnce(null);
    expect(await repository.findByWorkspaceAndUser('w-1', 'u-1')).toBeInstanceOf(WorkspaceMembership);
    await expect(repository.findByWorkspaceAndUser('w-1', 'missing')).resolves.toBeNull();
  });
  it('filters authorization lookup by active user status', async () => {
    findUnique.mockResolvedValue({ ...record(), user: { isActive: true } });
    await expect(repository.findActiveByWorkspaceAndUser('w-1', 'u-1')).resolves.toBeInstanceOf(WorkspaceMembership);
    expect(findUnique).toHaveBeenCalledWith({ where: { workspaceId_userId: { workspaceId: 'w-1', userId: 'u-1' } }, include: { user: { select: { isActive: true } } } });
    findUnique.mockResolvedValue({ ...record(), user: { isActive: false } });
    await expect(repository.findActiveByWorkspaceAndUser('w-1', 'u-1')).resolves.toBeNull();
  });
  it('lists by workspace and user', async () => {
    findMany.mockResolvedValue([record()]);
    await expect(repository.findByWorkspaceId('w-1')).resolves.toHaveLength(1);
    await expect(repository.findByUserId('u-1')).resolves.toHaveLength(1);
    expect(findMany).toHaveBeenCalledTimes(2);
  });
  it('propagates unexpected database errors', async () => {
    const error = new Error('database unavailable'); findUnique.mockRejectedValue(error);
    await expect(repository.findByWorkspaceAndUser('w-1', 'u-1')).rejects.toBe(error);
  });
});
