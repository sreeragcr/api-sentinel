
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaWorkspaceRepository } from './prisma-workspace.repository.js';

import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';

import { Workspace } from '../../domain/entities/workspace.entity.js';

import { WorkspaceSlugAlreadyExistsError } from '../../application/errors/workspace-slug-already-exists.error.js';

describe('PrismaWorkspaceRepository', () => {
  const create = vi.fn();
  const membershipCreate = vi.fn();
  const transaction = vi.fn();

  const prisma = {
    workspace: {
      create,
    },
    workspaceMembership: { create: membershipCreate },
    $transaction: transaction,
  } as unknown as PrismaService;

  let repository: PrismaWorkspaceRepository;

  const createWorkspace = () =>
    Workspace.create({
      id: 'workspace-123',
      name: 'API Sentinel',
      slug: 'api-sentinel',
      description: 'API testing platform',
    });

  beforeEach(() => {
    create.mockReset();
    membershipCreate.mockReset();
    transaction.mockReset();
    repository = new PrismaWorkspaceRepository(prisma);
  });

  describe('save()', () => {
    it('should persist workspace using Prisma', async () => {
      const workspace = createWorkspace();

      create.mockResolvedValue({
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
      });

      await repository.save(workspace);

      expect(create).toHaveBeenCalledWith({
        data: {
          id: workspace.id,
          name: workspace.name,
          slug: workspace.slug,
          description: workspace.description,
          createdAt: workspace.createdAt,
          updatedAt: workspace.updatedAt,
        },
      });
    });

    it('should return a reconstructed Workspace entity', async () => {
      const workspace = createWorkspace();

      create.mockResolvedValue({
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
      });

      const result = await repository.save(workspace);

      expect(result).toBeInstanceOf(Workspace);
      expect(result.id).toBe(workspace.id);
      expect(result.name).toBe(workspace.name);
      expect(result.slug).toBe(workspace.slug);
      expect(result.description).toBe(workspace.description);
    });

    it('should translate Prisma P2002 error into duplicate slug error', async () => {
      const workspace = createWorkspace();

      create.mockRejectedValue({
        code: 'P2002',
      });

      await expect(
        repository.save(workspace),
      ).rejects.toBeInstanceOf(
        WorkspaceSlugAlreadyExistsError,
      );
    });

    it('should propagate unexpected database errors', async () => {
      const workspace = createWorkspace();
      const databaseError = new Error('Database unavailable');

      create.mockRejectedValue(databaseError);

      await expect(
        repository.save(workspace),
      ).rejects.toBe(databaseError);
    });
  });

  describe('createWithOwner()', () => {
    it('creates workspace and OWNER membership on the transaction client', async () => {
      const workspace = createWorkspace();
      const record = { id: workspace.id, name: workspace.name, slug: workspace.slug, description: workspace.description, createdAt: workspace.createdAt, updatedAt: workspace.updatedAt };
      const tx = { workspace: { create: vi.fn().mockResolvedValue(record) }, workspaceMembership: { create: vi.fn().mockResolvedValue({}) } };
      transaction.mockImplementation(async (callback) => callback(tx));
      await repository.createWithOwner(workspace, 'user-123');
      expect(tx.workspace.create).toHaveBeenCalled();
      expect(tx.workspaceMembership.create).toHaveBeenCalledWith({ data: { workspaceId: workspace.id, userId: 'user-123', role: 'OWNER' } });
      expect(transaction).toHaveBeenCalledOnce();
    });

    it('propagates membership failure so the transaction rolls back', async () => {
      const workspace = createWorkspace();
      const error = new Error('membership failed');
      const tx = { workspace: { create: vi.fn().mockResolvedValue({ id: workspace.id, name: workspace.name, slug: workspace.slug, description: null, createdAt: workspace.createdAt, updatedAt: workspace.updatedAt }) }, workspaceMembership: { create: vi.fn().mockRejectedValue(error) } };
      transaction.mockImplementation(async (callback) => callback(tx));
      await expect(repository.createWithOwner(workspace, 'user-123')).rejects.toBe(error);
    });

    it('maps duplicate slug errors from the transaction', async () => {
      const workspace = createWorkspace();
      transaction.mockRejectedValue({ code: 'P2002' });
      await expect(repository.createWithOwner(workspace, 'user-123')).rejects.toBeInstanceOf(WorkspaceSlugAlreadyExistsError);
    });
  });
});
