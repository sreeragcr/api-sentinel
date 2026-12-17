import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import { WorkspaceMembership, WorkspaceRole } from '../../domain/entities/workspace-membership.entity.js';
import type { WorkspaceMembershipRepository } from '../../application/ports/workspace-membership.repository.js';

@Injectable()
export class PrismaWorkspaceMembershipRepository implements WorkspaceMembershipRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(membership: WorkspaceMembership): Promise<WorkspaceMembership> {
    const record = await this.prisma.workspaceMembership.create({ data: this.toData(membership) });
    return this.toDomain(record);
  }

  async update(membership: WorkspaceMembership): Promise<WorkspaceMembership> {
    const record = await this.prisma.workspaceMembership.update({
      where: { workspaceId_userId: { workspaceId: membership.workspaceId, userId: membership.userId } },
      data: { role: membership.role, updatedAt: membership.updatedAt },
    });
    return this.toDomain(record);
  }

  async findByWorkspaceAndUser(workspaceId: string, userId: string): Promise<WorkspaceMembership | null> {
    const record = await this.prisma.workspaceMembership.findUnique({ where: { workspaceId_userId: { workspaceId, userId } } });
    return record ? this.toDomain(record) : null;
  }

  async findActiveByWorkspaceAndUser(workspaceId: string, userId: string): Promise<WorkspaceMembership | null> {
    const record = await this.prisma.workspaceMembership.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      include: { user: { select: { isActive: true } } },
    });
    return record?.user.isActive ? this.toDomain(record) : null;
  }

  async findByWorkspaceId(workspaceId: string): Promise<WorkspaceMembership[]> {
    const records = await this.prisma.workspaceMembership.findMany({ where: { workspaceId }, orderBy: { createdAt: 'asc' } });
    return records.map((record) => this.toDomain(record));
  }

  async findByUserId(userId: string): Promise<WorkspaceMembership[]> {
    const records = await this.prisma.workspaceMembership.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    return records.map((record) => this.toDomain(record));
  }

  private toData(membership: WorkspaceMembership) {
    return { workspaceId: membership.workspaceId, userId: membership.userId, role: membership.role, createdAt: membership.createdAt, updatedAt: membership.updatedAt };
  }

  private toDomain(record: { workspaceId: string; userId: string; role: string; createdAt: Date; updatedAt: Date }): WorkspaceMembership {
    return WorkspaceMembership.reconstitute({ ...record, role: record.role as WorkspaceRole });
  }
}
