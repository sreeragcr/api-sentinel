import { GetApiDefinitionByIdUseCase } from '../../../api-registry/application/use-cases/get-api-definition-by-id.use-case.js';
import { GetApiEnvironmentByIdUseCase } from '../../../api-registry/application/use-cases/get-api-environment-by-id.use-case.js';
import { GetRestEndpointByIdUseCase } from '../../../api-registry/application/use-cases/get-rest-endpoint-by-id.use-case.js';
import { GetRestRequestConfigurationByEndpointIdUseCase } from '../../../api-registry/application/use-cases/get-rest-request-configuration-by-endpoint-id.use-case.js';
import { AuthenticationType } from '../../../api-registry/domain/enums/authentication-type.enum.js';
import { CredentialType } from '../../../credential/domain/enums/credential-type.enum.js';
import type { CredentialValue } from '../../../credential/domain/types/credential-value.type.js';
import { ResolveCredentialUseCase } from '../../../credential/application/use-cases/resolve-credential.use-case.js';
import {
  PROJECT_REPOSITORY,
  type ProjectRepository,
} from '../../../project/application/ports/project.repository.js';
import { ProjectNotFoundError } from '../../../project/application/errors/project-not-found.error.js';
import {
  HttpExecutionFailureError,
  InvalidExecutionTimeoutError,
  MissingRestRequestConfigurationError,
  DeletedProjectExecutionError,
  EnvironmentApiDefinitionMismatchError,
  UnsafeOutboundDestinationExecutionError,
  UnsafeOutboundDestinationError,
  RequestBuildFailureError,
} from '../errors/execution.errors.js';
import {
  HTTP_CLIENT,
  type HttpClientPort,
  type HttpResponse,
} from '../ports/http-client.port.js';
import { RestRequestBuilderService } from '../services/rest-request-builder.service.js';

export interface ExecuteRestRequestInput {
  endpointId: string;
  environmentId: string;
  timeoutMs?: number;
}

export const DEFAULT_EXECUTION_TIMEOUT_MS = 15000;
export const MAX_EXECUTION_TIMEOUT_MS = 60000;

export class ExecuteRestRequestUseCase {
  constructor(
    private readonly getEndpoint: GetRestEndpointByIdUseCase,
    private readonly getApiDefinition: GetApiDefinitionByIdUseCase,
    private readonly projects: ProjectRepository,
    private readonly getEnvironment: GetApiEnvironmentByIdUseCase,
    private readonly getConfiguration: GetRestRequestConfigurationByEndpointIdUseCase,
    private readonly resolveCredential: ResolveCredentialUseCase,
    private readonly requestBuilder: RestRequestBuilderService,
    private readonly httpClient: HttpClientPort,
  ) {}

  async execute(input: ExecuteRestRequestInput): Promise<HttpResponse> {
    const timeoutMs = input.timeoutMs ?? DEFAULT_EXECUTION_TIMEOUT_MS;
    if (
      !Number.isInteger(timeoutMs) ||
      timeoutMs <= 0 ||
      timeoutMs > MAX_EXECUTION_TIMEOUT_MS
    ) {
      throw new InvalidExecutionTimeoutError();
    }

    const endpoint = await this.getEndpoint.execute(input.endpointId);
    const apiDefinition = await this.getApiDefinition.execute(
      endpoint.apiDefinitionId,
    );
    const project = await this.projects.findById(apiDefinition.projectId);
    if (!project) {
      // Reuse the project module's established not-found error contract.
      throw new ProjectNotFoundError(apiDefinition.projectId);
    }
    if (project.deletedAt !== null) throw new DeletedProjectExecutionError();

    const environment = await this.getEnvironment.execute(input.environmentId);
    if (environment.apiDefinitionId !== endpoint.apiDefinitionId) {
      throw new EnvironmentApiDefinitionMismatchError();
    }

    const configuration = await this.getConfiguration.execute(endpoint.id);
    if (!configuration)
      throw new MissingRestRequestConfigurationError(endpoint.id);

    let credential: CredentialValue | null = null;
    const authentication = configuration.authentication;
    if (authentication.type !== AuthenticationType.NONE) {
      const expectedType =
        authentication.type === AuthenticationType.BEARER
          ? CredentialType.BEARER
          : authentication.type === AuthenticationType.BASIC
            ? CredentialType.BASIC
            : CredentialType.API_KEY;
      credential = await this.resolveCredential.execute({
        credentialId: authentication.credentialReference,
        workspaceId: project.workspaceId,
        expectedType,
      });
    }

    let request: ReturnType<RestRequestBuilderService['build']>;
    try {
      request = this.requestBuilder.build(
        environment,
        endpoint,
        configuration,
        credential,
        timeoutMs,
      );
    } catch {
      throw new RequestBuildFailureError();
    }
    try {
      return await this.httpClient.execute(request);
    } catch (error) {
      // Transport errors may contain URLs, request headers or credential data.
      if (error instanceof UnsafeOutboundDestinationError) {
        throw new UnsafeOutboundDestinationExecutionError();
      }
      throw new HttpExecutionFailureError();
    }
  }
}
