
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DeleteProjectUseCase } from './delete-project.use-case.js';

import { Project } from '../../domain/entities/project.entity.js';

import type {
  ProjectRepository,
} from '../ports/project.repository.js';

import {
  ProjectNotFoundError,
} from '../errors/project-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import type { WorkspaceMembershipRepository } from '../../../workspace-access/application/ports/workspace-membership.repository.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { WorkspaceAccessDeniedError } from '../../../workspace-access/application/errors/workspace-access-denied.error.js';

describe('DeleteProjectUseCase', () => {
  const save = vi.fn<ProjectRepository['save']>();
  const update = vi.fn<ProjectRepository['update']>();
  const findById = vi.fn<ProjectRepository['findById']>();

  const findByWorkspaceId =
    vi.fn<ProjectRepository['findByWorkspaceId']>();

  const findDeletedByWorkspaceId =
    vi.fn<ProjectRepository['findDeletedByWorkspaceId']>();

  const deleteById = vi.fn<ProjectRepository['deleteById']>();

  const projectRepository: ProjectRepository = {
    save,
    update,
    findById,
    findByWorkspaceId,
    findDeletedByWorkspaceId,
    deleteById,
  };

  let useCase: DeleteProjectUseCase;
  const membershipRepository: WorkspaceMembershipRepository = { save: vi.fn(), update: vi.fn(), findByWorkspaceAndUser: vi.fn(), findActiveByWorkspaceAndUser: vi.fn(), findByWorkspaceId: vi.fn(), findByUserId: vi.fn() };
  let accessChecker: WorkspaceAccessChecker;
  let assertCan: ReturnType<typeof vi.spyOn>;
  const actorId = '11111111-1111-4111-8111-111111111111';

  const createProject = () =>
    Project.create({
      id: 'project-123',
      workspaceId: 'workspace-123',
      name: 'Backend API',
      slug: 'backend-api',
      description: 'Original description',
    });

  beforeEach(() => {
    save.mockReset();
    update.mockReset();
    findById.mockReset();
    findByWorkspaceId.mockReset();
    findDeletedByWorkspaceId.mockReset();
    deleteById.mockReset();
    accessChecker = new WorkspaceAccessChecker(membershipRepository);
    assertCan = vi.spyOn(accessChecker, 'assertCan');
    assertCan.mockReset();
    assertCan.mockResolvedValue(undefined);

    findById.mockResolvedValue(createProject());

    update.mockImplementation(async (project) => project);

    useCase = new DeleteProjectUseCase(projectRepository, accessChecker);
  });

  it('denies soft deletion before state change or persistence', async () => {
    const project = createProject();
    findById.mockResolvedValue(project);
    assertCan.mockRejectedValue(new WorkspaceAccessDeniedError());
    await expect(useCase.execute({ userId: actorId, projectId: project.id })).rejects.toBeInstanceOf(WorkspaceAccessDeniedError);
    expect(project.deletedAt).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it('propagates authorization failures before persistence', async () => {
    const error = new Error('membership database unavailable');
    assertCan.mockRejectedValue(error);
    await expect(useCase.execute({ userId: actorId, projectId: 'project-123' })).rejects.toBe(error);
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects missing actor identity', async () => {
    await expect(useCase.execute({ userId: '', projectId: 'project-123' })).rejects.toThrow('Authenticated actor is required');
    expect(findById).not.toHaveBeenCalled();
  });

  describe('execute()', () => {
    it('should soft-delete an existing project', async () => {
      const result = await useCase.execute({
        userId: actorId,
        projectId: 'project-123',
      });

      expect(findById).toHaveBeenCalledWith('project-123');
      expect(assertCan).toHaveBeenCalledWith(actorId, 'workspace-123', WorkspacePermission.MANAGE_PROJECTS);

      expect(result.deletedAt).toBeInstanceOf(Date);

      expect(update).toHaveBeenCalledOnce();
      expect(update).toHaveBeenCalledWith(result);

      expect(result.name).toBe('Backend API');
      expect(result.slug).toBe('backend-api');
      expect(result.id).toBe('project-123');
    });

    it('should throw ProjectNotFoundError when project does not exist', async () => {
      findById.mockResolvedValue(null);

      await expect(
        useCase.execute({
          userId: actorId,
          projectId: 'missing-project',
        }),
      ).rejects.toBeInstanceOf(ProjectNotFoundError);

      expect(update).not.toHaveBeenCalled();
    });

    it('should not update a project that is already deleted', async () => {
      const deletedProject = createProject().softDelete();

      findById.mockResolvedValue(deletedProject);

      const result = await useCase.execute({
        userId: actorId,
        projectId: 'project-123',
      });

      expect(result).toBe(deletedProject);
      expect(result.deletedAt).toBe(deletedProject.deletedAt);

      expect(update).not.toHaveBeenCalled();
    });

    it('should propagate repository retrieval errors', async () => {
      const repositoryError = new Error('Database unavailable');

      findById.mockRejectedValue(repositoryError);

      await expect(
        useCase.execute({
          userId: actorId,
          projectId: 'project-123',
        }),
      ).rejects.toBe(repositoryError);

      expect(update).not.toHaveBeenCalled();
    });

    it('should propagate repository update errors', async () => {
      const repositoryError = new Error('Database unavailable');

      update.mockRejectedValue(repositoryError);

      await expect(
        useCase.execute({
          userId: actorId,
          projectId: 'project-123',
        }),
      ).rejects.toBe(repositoryError);
    });
  });
});
