
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GetProjectByIdUseCase } from './get-project-by-id.use-case.js';

import { Project } from '../../domain/entities/project.entity.js';

import type { ProjectRepository } from '../ports/project.repository.js';

import { ProjectNotFoundError } from '../errors/project-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import type { WorkspaceMembershipRepository } from '../../../workspace-access/application/ports/workspace-membership.repository.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { WorkspaceAccessDeniedError } from '../../../workspace-access/application/errors/workspace-access-denied.error.js';

describe('GetProjectByIdUseCase', () => {
  const save = vi.fn<ProjectRepository['save']>();
  const update = vi.fn<ProjectRepository['update']>();
  const findById = vi.fn<ProjectRepository['findById']>();
  const findByWorkspaceId =
    vi.fn<ProjectRepository['findByWorkspaceId']>();
  const findDeletedByWorkspaceId =
    vi.fn<ProjectRepository['findDeletedByWorkspaceId']>();
  const deleteById = vi.fn<ProjectRepository['deleteById']>();

  const repository: ProjectRepository = {
    save,
    update,
    findById,
    findByWorkspaceId,
    findDeletedByWorkspaceId,
    deleteById,
  };

  let useCase: GetProjectByIdUseCase;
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
      description: 'Backend API testing project',
    });

  beforeEach(() => {
    save.mockReset();
    update.mockReset();
    findById.mockReset();
    findByWorkspaceId.mockReset();
    accessChecker = new WorkspaceAccessChecker(membershipRepository);
    assertCan = vi.spyOn(accessChecker, 'assertCan');
    assertCan.mockReset();
    assertCan.mockResolvedValue(undefined);

    useCase = new GetProjectByIdUseCase(repository, accessChecker);
  });

  describe('execute()', () => {
    it('should return a project when it exists', async () => {
      const project = createProject();

      findById.mockResolvedValue(project);

      const result = await useCase.execute('project-123', actorId);

      expect(findById).toHaveBeenCalledWith('project-123');
      expect(assertCan).toHaveBeenCalledWith(actorId, 'workspace-123', WorkspacePermission.VIEW_WORKSPACE);
      expect(result).toBe(project);
      expect(result.name).toBe('Backend API');
    });

    it('should throw ProjectNotFoundError when project does not exist', async () => {
      findById.mockResolvedValue(null);

      await expect(
        useCase.execute('missing-project', actorId),
      ).rejects.toBeInstanceOf(ProjectNotFoundError);

      expect(findById).toHaveBeenCalledWith('missing-project');
    });

    it('should propagate repository errors', async () => {
      const repositoryError = new Error('Database unavailable');

      findById.mockRejectedValue(repositoryError);

      await expect(
        useCase.execute('project-123', actorId),
      ).rejects.toBe(repositoryError);
    });

    it('denies access without returning the project', async () => {
      const project = createProject();
      findById.mockResolvedValue(project);
      assertCan.mockRejectedValue(new WorkspaceAccessDeniedError());
      await expect(useCase.execute(project.id, actorId)).rejects.toBeInstanceOf(WorkspaceAccessDeniedError);
      expect(assertCan).toHaveBeenCalledWith(actorId, project.workspaceId, WorkspacePermission.VIEW_WORKSPACE);
    });

    it('rejects a missing actor before access', async () => {
      await expect(useCase.execute('project-123', '')).rejects.toThrow('Authenticated actor is required');
      expect(findById).not.toHaveBeenCalled();
    });

    it('propagates authorization infrastructure failures', async () => {
      findById.mockResolvedValue(createProject());
      const error = new Error('membership database unavailable');
      assertCan.mockRejectedValue(error);
      await expect(useCase.execute('project-123', actorId)).rejects.toBe(error);
    });
  });
});
