
import { Module } from '@nestjs/common';
import { join } from 'node:path';

import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { GraphQLModule } from '@nestjs/graphql';
import type { Request, Response } from 'express';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { HealthModule } from './modules/health/health.module.js';
import { WorkspaceModule } from './modules/workspace/workspace.module.js';
import { ProjectModule } from './modules/project/project.module.js';
import { ApiRegistryModule } from './modules/api-registry/api-registry.module.js';
import { CredentialModule } from './modules/credential/credential.module.js';
import { ApiExecutionModule } from './modules/api-execution/api-execution.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { PrismaModule } from './shared/infrastructure/database/prisma.module.js';
import { WorkspaceAccessModule } from './modules/workspace-access/workspace-access.module.js';

@Module({
  imports: [
    HealthModule,
    CredentialModule,
    PrismaModule,
    WorkspaceModule,
    ProjectModule,
    ApiRegistryModule,
    ApiExecutionModule,
    IdentityModule,
    WorkspaceAccessModule,

    
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      context: ({ req, res }: { req: Request; res: Response }) => ({ req, res }),
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
