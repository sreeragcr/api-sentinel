
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CreateProjectUseCase } from './create-project.use-case.js';

import {
  Project,
  InvalidProjectError,
} from '../../domain/entities/project.entity.js';

import type { ProjectRepository } from '../ports/project.repository.js';

import type {
  WorkspaceExistenceChecker,
} from '../ports/workspace-existence-checker.js';

import {
  WorkspaceNotFoundError,
} from '../errors/workspace-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import type { WorkspaceMembershipRepository } from '../../../workspace-access/application/ports/workspace-membership.repository.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { WorkspaceAccessDeniedError } from '../../../workspace-access/application/errors/workspace-access-denied.error.js';
import { WorkspaceMembership, WorkspaceRole } from '../../../workspace-access/domain/entities/workspace-membership.entity.js';

describe('CreateProjectUseCase', () => {
  const save = vi.fn<ProjectRepository['save']>();

  const findById = vi.fn<ProjectRepository['findById']>();

  const findByWorkspaceId =
    vi.fn<ProjectRepository['findByWorkspaceId']>();

  const findDeletedByWorkspaceId =
    vi.fn<ProjectRepository['findDeletedByWorkspaceId']>();

  const deleteById = vi.fn<ProjectRepository['deleteById']>();

  const existsById =
    vi.fn<WorkspaceExistenceChecker['existsById']>();

  const update = vi.fn<ProjectRepository['update']>();

  const projectRepository: ProjectRepository = {
    save,
    update,
    findById,
    findByWorkspaceId,
    findDeletedByWorkspaceId,
    deleteById,
  };

  const workspaceExistenceChecker: WorkspaceExistenceChecker = {
    existsById,
  };

  const membershipRepository: WorkspaceMembershipRepository = { save: vi.fn(), update: vi.fn(), findByWorkspaceAndUser: vi.fn(), findActiveByWorkspaceAndUser: vi.fn(), findByWorkspaceId: vi.fn(), findByUserId: vi.fn() };
  let accessChecker: WorkspaceAccessChecker;
  let assertCan: ReturnType<typeof vi.spyOn>;
  const actorId = '11111111-1111-4111-8111-111111111111';

  let useCase: CreateProjectUseCase;

  beforeEach(() => {
    save.mockReset();
    update.mockReset();
    findById.mockReset();
    findByWorkspaceId.mockReset();
    existsById.mockReset();
    accessChecker = new WorkspaceAccessChecker(membershipRepository);
    assertCan = vi.spyOn(accessChecker, 'assertCan');
    assertCan.mockReset();

    // Default mock behavior
    existsById.mockResolvedValue(true);
    assertCan.mockResolvedValue(undefined);

    save.mockImplementation(async (project) => project);

    update.mockImplementation(async (project) => project);

    findById.mockResolvedValue(null);

    findByWorkspaceId.mockResolvedValue({
      items: [],
      totalCount: 0,
    });

    useCase = new CreateProjectUseCase(
      projectRepository,
      workspaceExistenceChecker,
      accessChecker,
    );
  });

  describe('execute()', () => {
    it('should create and save a project successfully', async () => {
      const result = await useCase.execute({
        userId: actorId,
        workspaceId: 'workspace-123',
        name: 'Backend API',
        description: 'Backend API testing project',
      });

      expect(result).toBeInstanceOf(Project);
      expect(result.name).toBe('Backend API');
      expect(result.slug).toBe('backend-api');
      expect(result.workspaceId).toBe('workspace-123');
      expect(result.description).toBe('Backend API testing project');

      expect(existsById).toHaveBeenCalledWith('workspace-123');
      expect(assertCan).toHaveBeenCalledWith(actorId, 'workspace-123', WorkspacePermission.MANAGE_PROJECTS);
      expect(save).toHaveBeenCalledOnce();
      expect(save).toHaveBeenCalledWith(result);
    });

    it('should generate a normalized slug', async () => {
      const result = await useCase.execute({
        userId: actorId,
        workspaceId: 'workspace-123',
        name: 'Café & QA Team',
      });

      expect(result.name).toBe('Café & QA Team');
      expect(result.slug).toBe('cafe-qa-team');
    });

    it('should set description to null when not provided', async () => {
      const result = await useCase.execute({
        userId: actorId,
        workspaceId: 'workspace-123',
        name: 'Backend API',
      });

      expect(result.description).toBeNull();
    });

    it('should throw WorkspaceNotFoundError when workspace does not exist', async () => {
      existsById.mockResolvedValue(false);

      await expect(
        useCase.execute({
          userId: actorId,
          workspaceId: 'missing-workspace',
          name: 'Backend API',
        }),
      ).rejects.toBeInstanceOf(WorkspaceNotFoundError);

      expect(existsById).toHaveBeenCalledWith(
        'missing-workspace',
      );

      expect(save).not.toHaveBeenCalled();
    });

    it('should reject project names without valid slug characters', async () => {
      await expect(
        useCase.execute({
          userId: actorId,
          workspaceId: 'workspace-123',
          name: '🔥',
        }),
      ).rejects.toBeInstanceOf(InvalidProjectError);

      expect(existsById).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
    });

    it('should propagate repository errors', async () => {
      const repositoryError = new Error('Database unavailable');

      save.mockRejectedValue(repositoryError);

      await expect(
        useCase.execute({
          userId: actorId,
          workspaceId: 'workspace-123',
          name: 'Backend API',
        }),
      ).rejects.toBe(repositoryError);
    });

    it('should propagate workspace checker errors', async () => {
      const databaseError = new Error('Database connection failed');

      existsById.mockRejectedValue(databaseError);

      await expect(
        useCase.execute({
          userId: actorId,
          workspaceId: 'workspace-123',
          name: 'Backend API',
        }),
      ).rejects.toBe(databaseError);

      expect(save).not.toHaveBeenCalled();
    });

    it('denies creation before persistence', async () => {
      assertCan.mockRejectedValue(new WorkspaceAccessDeniedError());
      await expect(useCase.execute({ userId: actorId, workspaceId: 'workspace-123', name: 'Backend API' })).rejects.toBeInstanceOf(WorkspaceAccessDeniedError);
      expect(save).not.toHaveBeenCalled();
    });

    it('rejects a missing actor before authorization and persistence', async () => {
      await expect(useCase.execute({ userId: '', workspaceId: 'workspace-123', name: 'Backend API' })).rejects.toThrow('Authenticated actor is required');
      expect(assertCan).not.toHaveBeenCalled();
      expect(save).not.toHaveBeenCalled();
    });

    it('uses the target workspace and permission before persistence', async () => {
      await useCase.execute({ userId: actorId, workspaceId: 'target-workspace', name: 'Backend API' });
      expect(assertCan).toHaveBeenCalledWith(actorId, 'target-workspace', WorkspacePermission.MANAGE_PROJECTS);
      expect(assertCan.mock.invocationCallOrder[0]).toBeLessThan(save.mock.invocationCallOrder[0]);
    });

    it('denies a deactivated user through the real access checker', async () => {
      const membership = WorkspaceMembership.create({ workspaceId: 'workspace-123', userId: actorId, role: WorkspaceRole.ADMIN });
      vi.mocked(membershipRepository.findActiveByWorkspaceAndUser).mockResolvedValueOnce(membership).mockResolvedValueOnce(null);
      const realChecker = new WorkspaceAccessChecker(membershipRepository);
      const realUseCase = new CreateProjectUseCase(projectRepository, workspaceExistenceChecker, realChecker);
      await expect(realUseCase.execute({ userId: actorId, workspaceId: 'workspace-123', name: 'Allowed' })).resolves.toBeInstanceOf(Project);
      await expect(realUseCase.execute({ userId: actorId, workspaceId: 'workspace-123', name: 'Denied' })).rejects.toBeInstanceOf(WorkspaceAccessDeniedError);
      expect(save).toHaveBeenCalledOnce();
    });
  });
});
