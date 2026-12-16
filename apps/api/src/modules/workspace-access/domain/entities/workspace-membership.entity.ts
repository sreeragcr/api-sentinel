export enum WorkspaceRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
}

export class InvalidWorkspaceMembershipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidWorkspaceMembershipError';
  }
}

export interface WorkspaceMembershipProps {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  createdAt: Date;
  updatedAt: Date;
}

export class WorkspaceMembership {
  private readonly _createdAt: Date;
  private readonly _updatedAt: Date;

  private constructor(
    public readonly workspaceId: string,
    public readonly userId: string,
    public readonly role: WorkspaceRole,
    createdAt: Date,
    updatedAt: Date,
  ) {
    this._createdAt = new Date(createdAt);
    this._updatedAt = new Date(updatedAt);
  }

  get createdAt(): Date { return new Date(this._createdAt); }
  get updatedAt(): Date { return new Date(this._updatedAt); }

  static create(props: { workspaceId: string; userId: string; role: WorkspaceRole }): WorkspaceMembership {
    const workspaceId = props.workspaceId.trim();
    const userId = props.userId.trim();
    this.validate(workspaceId, userId, props.role);
    const now = new Date();
    return new WorkspaceMembership(workspaceId, userId, props.role, now, now);
  }

  static reconstitute(props: WorkspaceMembershipProps): WorkspaceMembership {
    this.validate(props.workspaceId, props.userId, props.role);
    return new WorkspaceMembership(props.workspaceId, props.userId, props.role, props.createdAt, props.updatedAt);
  }

  changeRole(role: WorkspaceRole): WorkspaceMembership {
    WorkspaceMembership.validate(this.workspaceId, this.userId, role);
    if (role === this.role) return this;
    return new WorkspaceMembership(this.workspaceId, this.userId, role, this.createdAt, new Date());
  }

  private static validate(workspaceId: string, userId: string, role: WorkspaceRole): void {
    if (!workspaceId) throw new InvalidWorkspaceMembershipError('Workspace ID cannot be empty');
    if (!userId) throw new InvalidWorkspaceMembershipError('User ID cannot be empty');
    if (!Object.values(WorkspaceRole).includes(role)) throw new InvalidWorkspaceMembershipError('Invalid workspace role');
  }
}
