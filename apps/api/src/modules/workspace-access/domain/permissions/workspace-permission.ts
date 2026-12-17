import { WorkspaceRole } from '../entities/workspace-membership.entity.js';

export enum WorkspacePermission {
  VIEW_WORKSPACE = 'VIEW_WORKSPACE',
  EXECUTE_API_REQUEST = 'EXECUTE_API_REQUEST',
  MANAGE_PROJECTS = 'MANAGE_PROJECTS',
  MANAGE_API_DEFINITIONS = 'MANAGE_API_DEFINITIONS',
  MANAGE_CREDENTIALS = 'MANAGE_CREDENTIALS',
  INVITE_MEMBERS = 'INVITE_MEMBERS',
  CHANGE_MEMBER_ROLES = 'CHANGE_MEMBER_ROLES',
  REMOVE_MEMBERS = 'REMOVE_MEMBERS',
  DELETE_WORKSPACE = 'DELETE_WORKSPACE',
}

const OWNER = Object.values(WorkspacePermission);
const ADMIN = [
  WorkspacePermission.VIEW_WORKSPACE,
  WorkspacePermission.EXECUTE_API_REQUEST,
  WorkspacePermission.MANAGE_PROJECTS,
  WorkspacePermission.MANAGE_API_DEFINITIONS,
  WorkspacePermission.MANAGE_CREDENTIALS,
  WorkspacePermission.INVITE_MEMBERS,
];
const MEMBER = [
  WorkspacePermission.VIEW_WORKSPACE,
  WorkspacePermission.EXECUTE_API_REQUEST,
  WorkspacePermission.MANAGE_API_DEFINITIONS,
];

export const WORKSPACE_PERMISSION_POLICY: Readonly<Record<WorkspaceRole, readonly WorkspacePermission[]>> = {
  [WorkspaceRole.OWNER]: OWNER,
  [WorkspaceRole.ADMIN]: ADMIN,
  [WorkspaceRole.MEMBER]: MEMBER,
};

export function roleHasPermission(role: WorkspaceRole, permission: WorkspacePermission): boolean {
  return WORKSPACE_PERMISSION_POLICY[role].includes(permission);
}
