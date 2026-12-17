import { describe, it, expect, vi, beforeEach } from 'vitest';

import { RestoreProjectUseCase } from './restore-project.use-case.js';
import { ProjectRepository } from '../ports/project.repository.js';
import { ProjectNotFoundError } from '../errors/project-not-found.error.js';
import { Project } from '../../domain/entities/project.entity.js';
import { WorkspaceAccessChecker } from '../../../workspace-access/application/services/workspace-access-checker.service.js';
import type { WorkspaceMembershipRepository } from '../../../workspace-access/application/ports/workspace-membership.repository.js';
import { WorkspacePermission } from '../../../workspace-access/domain/permissions/workspace-permission.js';
import { WorkspaceAccessDeniedError } from '../../../workspace-access/application/errors/workspace-access-denied.error.js';

describe('RestoreProjectUseCase', () => {
    let useCase: RestoreProjectUseCase;
    let projectRepository: ProjectRepository;

    let existingProject: Project;
    let deletedProject: Project;
    const actorId = '11111111-1111-4111-8111-111111111111';
    const membershipRepository: WorkspaceMembershipRepository = { save: vi.fn(), update: vi.fn(), findByWorkspaceAndUser: vi.fn(), findActiveByWorkspaceAndUser: vi.fn(), findByWorkspaceId: vi.fn(), findByUserId: vi.fn() };
    let accessChecker: WorkspaceAccessChecker;
    let assertCan: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        existingProject = Project.create({
            id: 'project-123',
            workspaceId: 'workspace-123',
            name: 'Payment Gateway',
            slug: 'payment-gateway',
            description: 'Payment API testing',
        });

        deletedProject = existingProject.softDelete();

        projectRepository = {
            save: vi.fn(),
            update: vi.fn(),
            findById: vi.fn(),
            findByWorkspaceId: vi.fn(),
            findDeletedByWorkspaceId: vi.fn(),
            deleteById: vi.fn(),
        } as unknown as ProjectRepository;

        accessChecker = new WorkspaceAccessChecker(membershipRepository);
        assertCan = vi.spyOn(accessChecker, 'assertCan');
        assertCan.mockReset();
        assertCan.mockResolvedValue(undefined);
        useCase = new RestoreProjectUseCase(projectRepository, accessChecker);
    });

    it('should restore a deleted project', async () => {
        vi.mocked(projectRepository.findById).mockResolvedValue(
            deletedProject,
        );

        vi.mocked(projectRepository.update).mockImplementation(
            async (project) => project,
        );

        const result = await useCase.execute({
            userId: actorId,
            projectId: deletedProject.id,
        });

        expect(result.deletedAt).toBeNull();
        expect(assertCan).toHaveBeenCalledWith(actorId, 'workspace-123', WorkspacePermission.MANAGE_PROJECTS);

        expect(projectRepository.update).toHaveBeenCalledOnce();
        expect(projectRepository.update).toHaveBeenCalledWith(
            expect.objectContaining({
                id: deletedProject.id,
                deletedAt: null,
            }),
        );
    });

    it('should throw ProjectNotFoundError when project does not exist', async () => {
        vi.mocked(projectRepository.findById).mockResolvedValue(null);

        await expect(
            useCase.execute({ projectId: 'missing-project', userId: actorId }),
        ).rejects.toThrow(ProjectNotFoundError);

        expect(projectRepository.update).not.toHaveBeenCalled();
    });

    it('should return existing project when it is already active', async () => {
        vi.mocked(projectRepository.findById).mockResolvedValue(
            existingProject,
        );

        const result = await useCase.execute({
            userId: actorId,
            projectId: existingProject.id,
        });

        expect(result).toBe(existingProject);
        expect(projectRepository.update).not.toHaveBeenCalled();
    });

    it('should propagate repository find errors', async () => {
        vi.mocked(projectRepository.findById).mockRejectedValue(
            new Error('Database connection failed'),
        );

        await expect(
            useCase.execute({ projectId: 'project-123', userId: actorId }),
        ).rejects.toThrow('Database connection failed');

        expect(projectRepository.update).not.toHaveBeenCalled();
    });

    it('should propagate repository update errors', async () => {
        vi.mocked(projectRepository.findById).mockResolvedValue(
            deletedProject,
        );

        vi.mocked(projectRepository.update).mockRejectedValue(
            new Error('Database update failed'),
        );

        await expect(
            useCase.execute({ projectId: deletedProject.id, userId: actorId }),
        ).rejects.toThrow('Database update failed');
    });

    it('denies restoration before state change or persistence', async () => {
        vi.mocked(projectRepository.findById).mockResolvedValue(deletedProject);
        assertCan.mockRejectedValue(new WorkspaceAccessDeniedError());
        await expect(useCase.execute({ userId: actorId, projectId: deletedProject.id })).rejects.toBeInstanceOf(WorkspaceAccessDeniedError);
        expect(deletedProject.deletedAt).not.toBeNull();
        expect(projectRepository.update).not.toHaveBeenCalled();
    });

    it('propagates authorization failures and rejects missing actors', async () => {
        const error = new Error('membership database unavailable');
        vi.mocked(projectRepository.findById).mockResolvedValue(deletedProject);
        assertCan.mockRejectedValue(error);
        await expect(useCase.execute({ userId: actorId, projectId: deletedProject.id })).rejects.toBe(error);
        await expect(useCase.execute({ userId: '', projectId: deletedProject.id })).rejects.toThrow('Authenticated actor is required');
    });
});
