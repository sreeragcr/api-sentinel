export class MissingRestRequestConfigurationError extends Error {
  constructor(endpointId: string) {
    super(`REST endpoint "${endpointId}" has no request configuration`);
    this.name = 'MissingRestRequestConfigurationError';
  }
}

export class DeletedProjectExecutionError extends Error {
  constructor() {
    super('The project for this endpoint is deleted');
    this.name = 'DeletedProjectExecutionError';
  }
}

export class EnvironmentApiDefinitionMismatchError extends Error {
  constructor() {
    super('Environment does not belong to the endpoint API definition');
    this.name = 'EnvironmentApiDefinitionMismatchError';
  }
}

export class InvalidExecutionTimeoutError extends Error {
  constructor() {
    super(
      'Execution timeout must be a positive integer no greater than 60000 ms',
    );
    this.name = 'InvalidExecutionTimeoutError';
  }
}

export class HttpExecutionFailureError extends Error {
  constructor() {
    super('The outbound HTTP request failed');
    this.name = 'HttpExecutionFailureError';
  }
}

export class UnsafeOutboundDestinationExecutionError extends Error {
  constructor() {
    super('The registered destination is not allowed for outbound requests');
    this.name = 'UnsafeOutboundDestinationExecutionError';
  }
}

export class UnsafeOutboundDestinationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeOutboundDestinationError';
  }
}

export class RequestBuildFailureError extends Error {
  constructor() {
    super('The registered request configuration could not be built');
    this.name = 'RequestBuildFailureError';
  }
}
