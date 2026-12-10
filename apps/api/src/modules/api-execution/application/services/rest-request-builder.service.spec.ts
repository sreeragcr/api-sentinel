
import { describe, expect, it, beforeEach } from 'vitest';
import { FormData } from 'undici';

import { ApiEnvironment } from '../../../api-registry/domain/entities/api-environment.entity.js';
import { RestEndpoint } from '../../../api-registry/domain/entities/rest-endpoint.entity.js';
import {
  RestRequestConfiguration,
  type AuthenticationConfig,
  type PathParameter,
  type QueryParameter,
  type RequestBody,
  type RequestHeader,
} from '../../../api-registry/domain/entities/rest-request-configuration.entity.js';

import { AuthenticationType } from '../../../api-registry/domain/enums/authentication-type.enum.js';
import { HttpMethod } from '../../../api-registry/domain/enums/http-method.enum.js';
import { RequestBodyType } from '../../../api-registry/domain/enums/request-body-type.enum.js';

import { CredentialType } from '../../../credential/domain/enums/credential-type.enum.js';
import type { CredentialValue } from '../../../credential/domain/types/credential-value.type.js';

import { RestRequestBuilderService } from './rest-request-builder.service.js';

describe('RestRequestBuilderService', () => {
  let builder: RestRequestBuilderService;

  const apiDefinitionId = 'api-definition-123';
  const endpointId = 'endpoint-123';

  const createEnvironment = () =>
    ApiEnvironment.create({
      id: 'environment-123',
      apiDefinitionId,
      name: 'Production',
      baseUrl: 'https://api.example.com/v1',
    });

  const createEndpoint = (
    path = '/users',
    method = HttpMethod.GET,
  ) =>
    RestEndpoint.create({
      id: endpointId,
      apiDefinitionId,
      name: 'Get Users',
      method,
      path,
    });

  const createConfiguration = (props?: {
    pathParameters?: PathParameter[];
    queryParameters?: QueryParameter[];
    headers?: RequestHeader[];
    authentication?: AuthenticationConfig;
    body?: RequestBody;
  }) =>
    RestRequestConfiguration.create({
      id: 'configuration-123',
      endpointId,
      ...props,
    });

  const buildRequest = (props?: {
    path?: string;
    method?: HttpMethod;
    pathParameters?: PathParameter[];
    queryParameters?: QueryParameter[];
    headers?: RequestHeader[];
    authentication?: AuthenticationConfig;
    body?: RequestBody;
    credential?: CredentialValue | null;
    timeoutMs?: number;
  }) => {
    const environment = createEnvironment();

    const endpoint = createEndpoint(
      props?.path,
      props?.method,
    );

    const configuration = createConfiguration({
      pathParameters: props?.pathParameters,
      queryParameters: props?.queryParameters,
      headers: props?.headers,
      authentication: props?.authentication,
      body: props?.body,
    });

    return builder.build(
      environment,
      endpoint,
      configuration,
      props?.credential ?? null,
      props?.timeoutMs ?? 5000,
    );
  };

  beforeEach(() => {
    builder = new RestRequestBuilderService();
  });

  describe('URL construction', () => {
    it('builds the URL using the environment base URL and endpoint path', () => {
      const request = buildRequest({
        path: '/users',
      });

      expect(request.url).toBe(
        'https://api.example.com/v1/users',
      );
    });

    it('replaces enabled path parameters', () => {
      const request = buildRequest({
        path: '/users/{userId}',
        pathParameters: [
          {
            key: 'userId',
            value: '42',
            enabled: true,
          },
        ],
      });

      expect(request.url).toBe(
        'https://api.example.com/v1/users/42',
      );
    });

    it('URL-encodes path parameter values', () => {
      const request = buildRequest({
        path: '/users/{userId}',
        pathParameters: [
          {
            key: 'userId',
            value: 'user name',
            enabled: true,
          },
        ],
      });

      expect(request.url).toBe(
        'https://api.example.com/v1/users/user%20name',
      );
    });

    it('rejects path parameters without matching placeholders', () => {
      expect(() =>
        buildRequest({
          path: '/users',
          pathParameters: [
            {
              key: 'userId',
              value: '42',
              enabled: true,
            },
          ],
        }),
      ).toThrow('Path parameter "userId" has no matching placeholder');
    });

    it('rejects unresolved path placeholders', () => {
      expect(() =>
        buildRequest({
          path: '/users/{userId}',
        }),
      ).toThrow('Endpoint path contains unresolved parameters');
    });

    it('ignores disabled path parameters', () => {
      expect(() =>
        buildRequest({
          path: '/users/{userId}',
          pathParameters: [
            {
              key: 'userId',
              value: '42',
              enabled: false,
            },
          ],
        }),
      ).toThrow('Endpoint path contains unresolved parameters');
    });

    it('includes enabled query parameters', () => {
      const request = buildRequest({
        queryParameters: [
          {
            key: 'page',
            value: '2',
            enabled: true,
          },
          {
            key: 'limit',
            value: '10',
            enabled: true,
          },
        ],
      });

      const url = new URL(request.url);

      expect(url.searchParams.get('page')).toBe('2');
      expect(url.searchParams.get('limit')).toBe('10');
    });

    it('ignores disabled query parameters', () => {
      const request = buildRequest({
        queryParameters: [
          {
            key: 'page',
            value: '2',
            enabled: false,
          },
        ],
      });

      const url = new URL(request.url);

      expect(url.searchParams.has('page')).toBe(false);
    });
  });

  describe('HTTP request properties', () => {
    it('uses the endpoint HTTP method', () => {
      const request = buildRequest({
        method: HttpMethod.POST,
      });

      expect(request.method).toBe(HttpMethod.POST);
    });

    it('uses the configured timeout', () => {
      const request = buildRequest({
        timeoutMs: 10000,
      });

      expect(request.timeoutMs).toBe(10000);
    });

    it('rejects invalid timeout values', () => {
      expect(() =>
        buildRequest({
          timeoutMs: 0,
        }),
      ).toThrow('Timeout must be a positive integer');
    });

    it('includes enabled custom headers', () => {
      const request = buildRequest({
        headers: [
          {
            key: 'Accept',
            value: 'application/json',
            enabled: true,
          },
          {
            key: 'X-Request-ID',
            value: 'request-123',
            enabled: true,
          },
        ],
      });

      expect(request.headers).toEqual({
        Accept: 'application/json',
        'X-Request-ID': 'request-123',
      });
    });

    it('ignores disabled custom headers', () => {
      const request = buildRequest({
        headers: [
          {
            key: 'X-Disabled',
            value: 'ignored',
            enabled: false,
          },
        ],
      });

      expect(request.headers).toEqual({});
    });
  });

  describe('authentication', () => {
    it('builds a Bearer authentication header', () => {
      const credential: CredentialValue = {
        type: CredentialType.BEARER,
        token: 'test-token',
      };

      const request = buildRequest({
        authentication: {
          type: AuthenticationType.BEARER,
          credentialReference: 'credential-123',
        },
        credential,
      });

      expect(request.headers.Authorization).toBe(
        'Bearer test-token',
      );
    });

    it('builds a Basic authentication header', () => {
      const credential: CredentialValue = {
        type: CredentialType.BASIC,
        username: 'test-user',
        password: 'test-password',
      };

      const request = buildRequest({
        authentication: {
          type: AuthenticationType.BASIC,
          credentialReference: 'credential-123',
        },
        credential,
      });

      const expected = Buffer.from(
        'test-user:test-password',
      ).toString('base64');

      expect(request.headers.Authorization).toBe(
        `Basic ${expected}`,
      );
    });

    it('adds an API key to request headers', () => {
      const credential: CredentialValue = {
        type: CredentialType.API_KEY,
        value: 'test-api-key',
      };

      const request = buildRequest({
        authentication: {
          type: AuthenticationType.API_KEY,
          keyName: 'X-API-Key',
          location: 'HEADER',
          credentialReference: 'credential-123',
        },
        credential,
      });

      expect(request.headers['X-API-Key']).toBe(
        'test-api-key',
      );
    });

    it('adds an API key to query parameters', () => {
      const credential: CredentialValue = {
        type: CredentialType.API_KEY,
        value: 'test-api-key',
      };

      const request = buildRequest({
        authentication: {
          type: AuthenticationType.API_KEY,
          keyName: 'api_key',
          location: 'QUERY',
          credentialReference: 'credential-123',
        },
        credential,
      });

      const url = new URL(request.url);

      expect(url.searchParams.get('api_key')).toBe(
        'test-api-key',
      );
    });

    it('rejects missing credentials when authentication is configured', () => {
      expect(() =>
        buildRequest({
          authentication: {
            type: AuthenticationType.BEARER,
            credentialReference: 'credential-123',
          },
        }),
      ).toThrow('Authentication credential is required');
    });

    it('rejects mismatched credential types', () => {
      const credential: CredentialValue = {
        type: CredentialType.BASIC,
        username: 'test-user',
        password: 'test-password',
      };

      expect(() =>
        buildRequest({
          authentication: {
            type: AuthenticationType.BEARER,
            credentialReference: 'credential-123',
          },
          credential,
        }),
      ).toThrow('Invalid bearer credential');
    });

    it('rejects unexpected credentials when authentication is NONE', () => {
      const credential: CredentialValue = {
        type: CredentialType.BEARER,
        token: 'test-token',
      };

      expect(() =>
        buildRequest({
          authentication: {
            type: AuthenticationType.NONE,
          },
          credential,
        }),
      ).toThrow('Unexpected credential provided');
    });

    it('overrides a manually configured Authorization header', () => {
      const credential: CredentialValue = {
        type: CredentialType.BEARER,
        token: 'real-token',
      };

      const request = buildRequest({
        headers: [
          {
            key: 'authorization',
            value: 'Bearer incorrect-token',
            enabled: true,
          },
        ],
        authentication: {
          type: AuthenticationType.BEARER,
          credentialReference: 'credential-123',
        },
        credential,
      });

      expect(request.headers.Authorization).toBe(
        'Bearer real-token',
      );

      expect(request.headers.authorization).toBeUndefined();
    });
  });

  describe('request body', () => {
    it('returns undefined for NONE body type', () => {
      const request = buildRequest({
        body: {
          type: RequestBodyType.NONE,
        },
      });

      expect(request.body).toBeUndefined();
    });

    it('builds a JSON request body', () => {
      const content = JSON.stringify({
        name: 'John',
        email: 'john@example.com',
      });

      const request = buildRequest({
        method: HttpMethod.POST,
        body: {
          type: RequestBodyType.JSON,
          content,
        },
      });

      expect(request.body).toBe(content);
      expect(request.headers['Content-Type']).toBe(
        'application/json',
      );
    });

    it('preserves an explicitly configured JSON content type', () => {
      const request = buildRequest({
        headers: [
          {
            key: 'content-type',
            value: 'application/vnd.api+json',
            enabled: true,
          },
        ],
        body: {
          type: RequestBodyType.JSON,
          content: '{"name":"John"}',
        },
      });

      expect(request.headers['content-type']).toBe(
        'application/vnd.api+json',
      );

      expect(request.headers['Content-Type']).toBeUndefined();
    });

    it('builds a URL-encoded form body', () => {
      const request = buildRequest({
        method: HttpMethod.POST,
        body: {
          type: RequestBodyType.FORM_URLENCODED,
          fields: [
            {
              key: 'username',
              value: 'john',
              enabled: true,
            },
            {
              key: 'password',
              value: 'secret',
              enabled: true,
            },
          ],
        },
      });

      expect(request.body).toBe(
        'username=john&password=secret',
      );

      expect(request.headers['Content-Type']).toBe(
        'application/x-www-form-urlencoded',
      );
    });

    it('excludes disabled URL-encoded form fields', () => {
      const request = buildRequest({
        body: {
          type: RequestBodyType.FORM_URLENCODED,
          fields: [
            {
              key: 'username',
              value: 'john',
              enabled: true,
            },
            {
              key: 'password',
              value: 'secret',
              enabled: false,
            },
          ],
        },
      });

      expect(request.body).toBe('username=john');
    });

    it('builds a multipart FormData body', () => {
      const request = buildRequest({
        method: HttpMethod.POST,
        body: {
          type: RequestBodyType.MULTIPART,
          fields: [
            {
              key: 'username',
              value: 'john',
              enabled: true,
            },
          ],
        },
      });

      expect(request.body).toBeInstanceOf(FormData);

      expect((request.body as FormData).get('username')).toBe(
        'john',
      );

      expect(request.headers['Content-Type']).toBeUndefined();
    });

    it('builds a raw text request body', () => {
      const request = buildRequest({
        method: HttpMethod.POST,
        body: {
          type: RequestBodyType.RAW_TEXT,
          content: 'Hello API',
        },
      });

      expect(request.body).toBe('Hello API');
    });

    it('uses the configured raw text content type', () => {
      const request = buildRequest({
        method: HttpMethod.POST,
        body: {
          type: RequestBodyType.RAW_TEXT,
          content: '<message>Hello</message>',
          contentType: 'application/xml',
        },
      });

      expect(request.body).toBe(
        '<message>Hello</message>',
      );

      expect(request.headers['Content-Type']).toBe(
        'application/xml',
      );
    });
  });

  describe('input validation', () => {
    it('rejects an environment belonging to a different API definition', () => {
      const environment = ApiEnvironment.create({
        id: 'environment-123',
        apiDefinitionId: 'different-api',
        name: 'Production',
        baseUrl: 'https://api.example.com',
      });

      const endpoint = createEndpoint();
      const configuration = createConfiguration();

      expect(() =>
        builder.build(
          environment,
          endpoint,
          configuration,
          null,
          5000,
        ),
      ).toThrow(
        'Endpoint and environment do not belong to the same API',
      );
    });

    it('rejects a request configuration belonging to another endpoint', () => {
      const environment = createEnvironment();
      const endpoint = createEndpoint();

      const configuration = RestRequestConfiguration.create({
        id: 'configuration-123',
        endpointId: 'different-endpoint',
      });

      expect(() =>
        builder.build(
          environment,
          endpoint,
          configuration,
          null,
          5000,
        ),
      ).toThrow(
        'Request configuration does not belong to this endpoint',
      );
    });
  });
});
