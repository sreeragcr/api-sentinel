import { Module } from '@nestjs/common';
import { ApiRegistryModule } from '../api-registry/api-registry.module.js';
import { CredentialModule } from '../credential/credential.module.js';
import { ProjectModule } from '../project/project.module.js';
import {
  PROJECT_REPOSITORY,
  type ProjectRepository,
} from '../project/application/ports/project.repository.js';
import { GetRestEndpointByIdUseCase } from '../api-registry/application/use-cases/get-rest-endpoint-by-id.use-case.js';
import { GetApiDefinitionByIdUseCase } from '../api-registry/application/use-cases/get-api-definition-by-id.use-case.js';
import { GetApiEnvironmentByIdUseCase } from '../api-registry/application/use-cases/get-api-environment-by-id.use-case.js';
import { GetRestRequestConfigurationByEndpointIdUseCase } from '../api-registry/application/use-cases/get-rest-request-configuration-by-endpoint-id.use-case.js';
import { ResolveCredentialUseCase } from '../credential/application/use-cases/resolve-credential.use-case.js';
import {
  HTTP_CLIENT,
  type HttpClientPort,
} from './application/ports/http-client.port.js';
import { RestRequestBuilderService } from './application/services/rest-request-builder.service.js';
import { ExecuteRestRequestUseCase } from './application/use-cases/execute-rest-request.use-case.js';
import { FetchHttpClientAdapter } from './infrastructure/http/fetch-http-client.adapter.js';
import { OutboundDestinationValidatorService } from './infrastructure/http/outbound-destination-validator.service.js';
import { ApiExecutionResolver } from './presentation/graphql/api-execution.resolver.js';

@Module({
  imports: [ApiRegistryModule, ProjectModule, CredentialModule],
  providers: [
    ApiExecutionResolver,
    RestRequestBuilderService,
    OutboundDestinationValidatorService,
    FetchHttpClientAdapter,
    { provide: HTTP_CLIENT, useExisting: FetchHttpClientAdapter },
    {
      provide: ExecuteRestRequestUseCase,
      inject: [
        GetRestEndpointByIdUseCase,
        GetApiDefinitionByIdUseCase,
        PROJECT_REPOSITORY,
        GetApiEnvironmentByIdUseCase,
        GetRestRequestConfigurationByEndpointIdUseCase,
        ResolveCredentialUseCase,
        RestRequestBuilderService,
        HTTP_CLIENT,
      ],
      useFactory: (
        endpoint: GetRestEndpointByIdUseCase,
        definition: GetApiDefinitionByIdUseCase,
        projects: ProjectRepository,
        environment: GetApiEnvironmentByIdUseCase,
        configuration: GetRestRequestConfigurationByEndpointIdUseCase,
        credential: ResolveCredentialUseCase,
        builder: RestRequestBuilderService,
        client: HttpClientPort,
      ) =>
        new ExecuteRestRequestUseCase(
          endpoint,
          definition,
          projects,
          environment,
          configuration,
          credential,
          builder,
          client,
        ),
    },
  ],
})
export class ApiExecutionModule {}
