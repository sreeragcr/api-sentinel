import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/infrastructure/database/prisma.module.js';
import { WORKSPACE_MEMBERSHIP_REPOSITORY } from './application/ports/workspace-membership.repository.js';
import { WorkspaceAccessChecker } from './application/services/workspace-access-checker.service.js';
import { PrismaWorkspaceMembershipRepository } from './infrastructure/persistence/prisma-workspace-membership.repository.js';

@Module({
  imports: [PrismaModule],
  providers: [
    PrismaWorkspaceMembershipRepository,
    { provide: WORKSPACE_MEMBERSHIP_REPOSITORY, useExisting: PrismaWorkspaceMembershipRepository },
    WorkspaceAccessChecker,
  ],
  exports: [WorkspaceAccessChecker, WORKSPACE_MEMBERSHIP_REPOSITORY],
})
export class WorkspaceAccessModule {}
