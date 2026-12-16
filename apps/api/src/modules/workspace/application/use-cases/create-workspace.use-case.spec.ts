
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CreateWorkspaceUseCase } from './create-workspace.use-case.js';

import {
  Workspace,
  InvalidWorkspaceError,
} from '../../domain/entities/workspace.entity.js';

import {
  WorkspaceRepository,
} from '../ports/workspace.repository.js';

import {
  WorkspaceSlugAlreadyExistsError,
} from '../errors/workspace-slug-already-exists.error.js';
import { UserNotFoundError } from '../../../identity/application/errors/user-not-found.error.js';
import { InvalidCredentialsError } from '../../../identity/application/errors/invalid-credentials.error.js';

describe('CreateWorkspaceUseCase', () => {
  const save = vi.fn<WorkspaceRepository['save']>();
  const createWithOwner = vi.fn<WorkspaceRepository['createWithOwner']>();
  const findById = vi.fn();

  const repository: WorkspaceRepository = {
    save, createWithOwner,
  };

  let useCase: CreateWorkspaceUseCase;

  beforeEach(() => {
    save.mockReset();
    createWithOwner.mockReset();
    findById.mockReset();
    findById.mockResolvedValue({ id: 'owner-123', isActive: true });

    // Simulate successful repository persistence.
    save.mockImplementation(async (workspace) => workspace);
    createWithOwner.mockImplementation(async (workspace) => workspace);

    useCase = new CreateWorkspaceUseCase(repository, { findById } as never);
  });

  describe('execute()', () => {
    it('should create and save a workspace successfully', async () => {
      const result = await useCase.execute({ ownerUserId: 'owner-123',
        name: 'API Sentinel',
        description: 'API testing platform',
      });

      expect(createWithOwner).toHaveBeenCalledOnce();

      const savedWorkspace = createWithOwner.mock.calls[0][0];

      expect(savedWorkspace).toBeInstanceOf(Workspace);
      expect(savedWorkspace.name).toBe('API Sentinel');
      expect(savedWorkspace.slug).toBe('api-sentinel');
      expect(savedWorkspace.description).toBe(
        'API testing platform',
      );

      expect(result).toBe(savedWorkspace);
    });

    it('should trim whitespace from workspace name', async () => {
      const result = await useCase.execute({ ownerUserId: 'owner-123',
        name: '  Development Team  ',
      });

      expect(result.name).toBe('Development Team');
      expect(result.slug).toBe('development-team');
    });

    it('should generate a normalized slug', async () => {
      const result = await useCase.execute({ ownerUserId: 'owner-123',
        name: 'Café & QA Team',
      });

      expect(result.slug).toBe('cafe-qa-team');
    });

    it('should use null when description is not provided', async () => {
      const result = await useCase.execute({ ownerUserId: 'owner-123',
        name: 'Development Team',
      });

      expect(result.description).toBeNull();
    });

    it('should throw an error when workspace name has no valid slug', async () => {
      await expect(
        useCase.execute({ ownerUserId: 'owner-123',
          name: '🔥',
        }),
      ).rejects.toBeInstanceOf(InvalidWorkspaceError);

      expect(createWithOwner).not.toHaveBeenCalled();
    });

    it('should propagate duplicate workspace errors from repository', async () => {
      const repositoryError =
        new WorkspaceSlugAlreadyExistsError('api-sentinel');

      createWithOwner.mockRejectedValue(repositoryError);

      await expect(
        useCase.execute({ ownerUserId: 'owner-123',
          name: 'API Sentinel',
        }),
      ).rejects.toBe(repositoryError);
    });

    it('should reject a nonexistent owner before persistence', async () => {
      findById.mockResolvedValue(null);
      await expect(useCase.execute({ ownerUserId: 'missing', name: 'API Sentinel' })).rejects.toBeInstanceOf(UserNotFoundError);
      expect(createWithOwner).not.toHaveBeenCalled();
    });

    it('should reject an inactive owner before persistence', async () => {
      findById.mockResolvedValue({ id: 'owner-123', isActive: false });
      await expect(useCase.execute({ ownerUserId: 'owner-123', name: 'API Sentinel' })).rejects.toBeInstanceOf(InvalidCredentialsError);
      expect(createWithOwner).not.toHaveBeenCalled();
    });
  });
});
