export class WorkspaceAccessDeniedError extends Error {
  constructor() {
    super('Workspace access denied');
    this.name = 'WorkspaceAccessDeniedError';
  }
}
