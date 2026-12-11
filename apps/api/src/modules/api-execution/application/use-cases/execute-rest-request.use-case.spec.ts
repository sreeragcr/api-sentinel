import { describe, expect, it, vi } from 'vitest';
import { AuthenticationType } from '../../../api-registry/domain/enums/authentication-type.enum.js';
import { CredentialType } from '../../../credential/domain/enums/credential-type.enum.js';
import { ExecuteRestRequestUseCase } from './execute-rest-request.use-case.js';
import {
  EnvironmentApiDefinitionMismatchError,
  MissingRestRequestConfigurationError,
  DeletedProjectExecutionError,
} from '../errors/execution.errors.js';
import { ProjectNotFoundError } from '../../../project/application/errors/project-not-found.error.js';

const endpoint = {
  id: 'endpoint',
  apiDefinitionId: 'api',
  method: 'GET',
  path: '/',
};
const environment = { id: 'env', apiDefinitionId: 'api' };
const configuration = {
  endpointId: 'endpoint',
  authentication: { type: AuthenticationType.NONE },
};

function setup(overrides: Record<string, unknown> = {}) {
  const getEndpoint = { execute: vi.fn().mockResolvedValue(endpoint) };
  const getDefinition = {
    execute: vi.fn().mockResolvedValue({ projectId: 'project' }),
  };
  const projects = {
    findById: vi
      .fn()
      .mockResolvedValue({ deletedAt: null, workspaceId: 'derived-workspace' }),
  };
  const getEnvironment = { execute: vi.fn().mockResolvedValue(environment) };
  const getConfiguration = {
    execute: vi.fn().mockResolvedValue(configuration),
  };
  const resolveCredential = {
    execute: vi
      .fn()
      .mockResolvedValue({ type: CredentialType.BEARER, token: 'secret' }),
  };
  const requestBuilder = {
    build: vi
      .fn()
      .mockReturnValue({ url: 'https://example.com', timeoutMs: 15000 }),
  };
  const httpClient = {
    execute: vi
      .fn()
      .mockResolvedValue({
        statusCode: 200,
        headers: {},
        body: 'ok',
        durationMs: 2,
      }),
  };
  Object.assign(getEndpoint, overrides.getEndpoint);
  Object.assign(getDefinition, overrides.getDefinition);
  Object.assign(projects, overrides.projects);
  Object.assign(getEnvironment, overrides.getEnvironment);
  Object.assign(getConfiguration, overrides.getConfiguration);
  Object.assign(resolveCredential, overrides.resolveCredential);
  const useCase = new ExecuteRestRequestUseCase(
    getEndpoint as never,
    getDefinition as never,
    projects as never,
    getEnvironment as never,
    getConfiguration as never,
    resolveCredential as never,
    requestBuilder as never,
    httpClient as never,
  );
  return { useCase, projects, resolveCredential, requestBuilder, httpClient };
}

describe('ExecuteRestRequestUseCase', () => {
  it('executes without resolving credentials for NONE auth', async () => {
    const ctx = setup();
    await expect(
      ctx.useCase.execute({ endpointId: 'endpoint', environmentId: 'env' }),
    ).resolves.toMatchObject({ statusCode: 200 });
    expect(ctx.resolveCredential.execute).not.toHaveBeenCalled();
    expect(ctx.requestBuilder.build).toHaveBeenCalledWith(
      environment,
      endpoint,
      configuration,
      null,
      15000,
    );
  });

  it('resolves credentials in the project derived workspace', async () => {
    const authConfiguration = {
      ...configuration,
      authentication: {
        type: AuthenticationType.API_KEY,
        credentialReference: 'credential',
        keyName: 'x-key',
        location: 'HEADER',
      },
    };
    const ctx = setup({
      getConfiguration: {
        execute: vi.fn().mockResolvedValue(authConfiguration),
      },
    });
    await ctx.useCase.execute({
      endpointId: 'endpoint',
      environmentId: 'env',
      timeoutMs: 1200,
    });
    expect(ctx.resolveCredential.execute).toHaveBeenCalledWith({
      credentialId: 'credential',
      workspaceId: 'derived-workspace',
      expectedType: CredentialType.API_KEY,
    });
  });

  it('rejects a missing project', async () => {
    const ctx = setup({
      projects: { findById: vi.fn().mockResolvedValue(null) },
    });
    await expect(
      ctx.useCase.execute({ endpointId: 'endpoint', environmentId: 'env' }),
    ).rejects.toBeInstanceOf(ProjectNotFoundError);
  });

  it('rejects a deleted project', async () => {
    const ctx = setup({
      projects: {
        findById: vi
          .fn()
          .mockResolvedValue({
            deletedAt: new Date(),
            workspaceId: 'derived-workspace',
          }),
      },
    });
    await expect(
      ctx.useCase.execute({ endpointId: 'endpoint', environmentId: 'env' }),
    ).rejects.toBeInstanceOf(DeletedProjectExecutionError);
  });

  it('rejects an environment from a different API', async () => {
    const ctx = setup({
      getEnvironment: {
        execute: vi
          .fn()
          .mockResolvedValue({
            ...environment,
            apiDefinitionId: 'another-api',
          }),
      },
    });
    await expect(
      ctx.useCase.execute({ endpointId: 'endpoint', environmentId: 'env' }),
    ).rejects.toBeInstanceOf(EnvironmentApiDefinitionMismatchError);
  });

  it('rejects missing request configuration', async () => {
    const ctx = setup({
      getConfiguration: { execute: vi.fn().mockResolvedValue(null) },
    });
    await expect(
      ctx.useCase.execute({ endpointId: 'endpoint', environmentId: 'env' }),
    ).rejects.toBeInstanceOf(MissingRestRequestConfigurationError);
  });
});
