
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GetDeletedProjectsByWorkspaceUseCase } from './get-deleted-projects-by-workspace.use-case.js';

import { ProjectRepository } from '../ports/project.repository.js';

import { WorkspaceExistenceChecker } from '../ports/workspace-existence-checker.js';

import { WorkspaceNotFoundError } from '../errors/workspace-not-found.error.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import type { WorkspaceMembershipRepository } from '../../../workspace-access/application/ports/workspace-membership.repository.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { WorkspaceAccessDeniedError } from '../../../workspace-access/application/errors/workspace-access-denied.error.js';

describe('GetDeletedProjectsByWorkspaceUseCase', () => {
  let useCase: GetDeletedProjectsByWorkspaceUseCase;

  let projectRepository: ProjectRepository;
  let workspaceExistenceChecker: WorkspaceExistenceChecker;

  const workspaceId = 'workspace-123';
  const actorId = '11111111-1111-4111-8111-111111111111';
  const membershipRepository: WorkspaceMembershipRepository = { save: vi.fn(), update: vi.fn(), findByWorkspaceAndUser: vi.fn(), findActiveByWorkspaceAndUser: vi.fn(), findByWorkspaceId: vi.fn(), findByUserId: vi.fn() };
  let accessChecker: WorkspaceAccessChecker;
  let assertCan: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    projectRepository = {
      save: vi.fn(),
      update: vi.fn(),
      findById: vi.fn(),
      findByWorkspaceId: vi.fn(),
      findDeletedByWorkspaceId: vi.fn(),
      deleteById: vi.fn(),
    } as unknown as ProjectRepository;

    workspaceExistenceChecker = {
      existsById: vi.fn(),
    } as unknown as WorkspaceExistenceChecker;

    accessChecker = new WorkspaceAccessChecker(membershipRepository);
    assertCan = vi.spyOn(accessChecker, 'assertCan');
    assertCan.mockReset();
    assertCan.mockResolvedValue(undefined);
    useCase = new GetDeletedProjectsByWorkspaceUseCase(
      projectRepository,
      workspaceExistenceChecker,
      accessChecker,
    );
  });

  it('should retrieve deleted projects for a workspace', async () => {
    const expectedResult = {
      items: [],
      totalCount: 0,
    };

    vi.mocked(workspaceExistenceChecker.existsById)
      .mockResolvedValue(true);

    vi.mocked(projectRepository.findDeletedByWorkspaceId)
      .mockResolvedValue(expectedResult);

    const result = await useCase.execute({
      userId: actorId,
      workspaceId,
      offset: 0,
      limit: 20,
    });

    expect(result).toEqual(expectedResult);
    expect(assertCan).toHaveBeenCalledWith(actorId, workspaceId, WorkspacePermission.VIEW_WORKSPACE);

    expect(projectRepository.findDeletedByWorkspaceId)
      .toHaveBeenCalledWith(workspaceId, {
        offset: 0,
        limit: 20,
      });
  });

  it('should return an empty result when no deleted projects exist', async () => {
    vi.mocked(workspaceExistenceChecker.existsById)
      .mockResolvedValue(true);

    vi.mocked(projectRepository.findDeletedByWorkspaceId)
      .mockResolvedValue({
        items: [],
        totalCount: 0,
      });

    const result = await useCase.execute({
      userId: actorId,
      workspaceId,
      offset: 0,
      limit: 20,
    });

    expect(result.items).toEqual([]);
    expect(result.totalCount).toBe(0);
  });

  it('should throw WorkspaceNotFoundError when workspace does not exist', async () => {
    vi.mocked(workspaceExistenceChecker.existsById)
      .mockResolvedValue(false);

    await expect(
      useCase.execute({
        userId: actorId,
        workspaceId,
        offset: 0,
        limit: 20,
      }),
    ).rejects.toThrow(WorkspaceNotFoundError);

    expect(projectRepository.findDeletedByWorkspaceId)
      .not.toHaveBeenCalled();
  });

  it('should propagate workspace checker errors', async () => {
    vi.mocked(workspaceExistenceChecker.existsById)
      .mockRejectedValue(new Error('Database connection failed'));

    await expect(
      useCase.execute({
        userId: actorId,
        workspaceId,
        offset: 0,
        limit: 20,
      }),
    ).rejects.toThrow('Database connection failed');

    expect(projectRepository.findDeletedByWorkspaceId)
      .not.toHaveBeenCalled();
  });

  it('should propagate repository errors', async () => {
    vi.mocked(workspaceExistenceChecker.existsById)
      .mockResolvedValue(true);

    vi.mocked(projectRepository.findDeletedByWorkspaceId)
      .mockRejectedValue(new Error('Database query failed'));

    await expect(
      useCase.execute({
        userId: actorId,
        workspaceId,
        offset: 0,
        limit: 20,
      }),
    ).rejects.toThrow('Database query failed');
  });

  it('should pass the requested pagination values to the repository', async () => {
    vi.mocked(workspaceExistenceChecker.existsById)
      .mockResolvedValue(true);

    vi.mocked(projectRepository.findDeletedByWorkspaceId)
      .mockResolvedValue({
        items: [],
        totalCount: 0,
      });

    await useCase.execute({
      userId: actorId,
      workspaceId,
      offset: 10,
      limit: 5,
    });

    expect(projectRepository.findDeletedByWorkspaceId)
      .toHaveBeenCalledWith(workspaceId, {
        offset: 10,
        limit: 5,
      });
  });

  it('denies listing before repository access', async () => {
    assertCan.mockRejectedValue(new WorkspaceAccessDeniedError());
    await expect(useCase.execute({ userId: actorId, workspaceId, offset: 0, limit: 20 })).rejects.toBeInstanceOf(WorkspaceAccessDeniedError);
    expect(projectRepository.findDeletedByWorkspaceId).not.toHaveBeenCalled();
  });

  it('rejects a missing actor before authorization', async () => {
    await expect(useCase.execute({ userId: '', workspaceId, offset: 0, limit: 20 })).rejects.toThrow('Authenticated actor is required');
    expect(assertCan).not.toHaveBeenCalled();
    expect(projectRepository.findDeletedByWorkspaceId).not.toHaveBeenCalled();
  });

  it('uses the requested workspace and VIEW_WORKSPACE permission', async () => {
    vi.mocked(workspaceExistenceChecker.existsById).mockResolvedValue(true);
    await useCase.execute({ userId: actorId, workspaceId: 'target-workspace', offset: 0, limit: 20 });
    expect(assertCan).toHaveBeenCalledWith(actorId, 'target-workspace', WorkspacePermission.VIEW_WORKSPACE);
  });
});
