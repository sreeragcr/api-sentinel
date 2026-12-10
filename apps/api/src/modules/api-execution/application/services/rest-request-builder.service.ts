import { FormData } from 'undici';

import type { HttpRequest } from '../ports/http-client.port.js';

import type { ApiEnvironment } from '../../../api-registry/domain/entities/api-environment.entity.js';
import type { RestEndpoint } from '../../../api-registry/domain/entities/rest-endpoint.entity.js';
import type {
  RequestBody,
  RestRequestConfiguration,
} from '../../../api-registry/domain/entities/rest-request-configuration.entity.js';
import { AuthenticationType } from '../../../api-registry/domain/enums/authentication-type.enum.js';
import { RequestBodyType } from '../../../api-registry/domain/enums/request-body-type.enum.js';
import { CredentialType } from '../../../credential/domain/enums/credential-type.enum.js';
import type { CredentialValue } from '../../../credential/domain/types/credential-value.type.js';

export class RestRequestBuilderService {
  build(
    environment: ApiEnvironment,
    endpoint: RestEndpoint,
    configuration: RestRequestConfiguration,
    credential: CredentialValue | null,
    timeoutMs: number,
  ): HttpRequest {
    this.validateInput(
      environment,
      endpoint,
      configuration,
      timeoutMs,
    );

    const url = this.buildUrl(
      environment,
      endpoint,
      configuration,
    );
    const headers = this.buildHeaders(configuration);

    this.applyAuthentication(
      url,
      headers,
      configuration,
      credential,
    );

    const body = this.buildBody(configuration.body, headers);

    return {
      url: url.toString(),
      method: endpoint.method,
      headers,
      body,
      timeoutMs,
    };
  }

  private validateInput(
    environment: ApiEnvironment,
    endpoint: RestEndpoint,
    configuration: RestRequestConfiguration,
    timeoutMs: number,
  ): void {
    if (environment.apiDefinitionId !== endpoint.apiDefinitionId) {
      throw new Error(
        'Endpoint and environment do not belong to the same API',
      );
    }

    if (configuration.endpointId !== endpoint.id) {
      throw new Error(
        'Request configuration does not belong to this endpoint',
      );
    }

    if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
      throw new Error('Timeout must be a positive integer');
    }
  }

  private buildUrl(
    environment: ApiEnvironment,
    endpoint: RestEndpoint,
    configuration: RestRequestConfiguration,
  ): URL {
    let path = endpoint.path;

    for (const parameter of configuration.pathParameters) {
      if (!parameter.enabled) {
        continue;
      }

      const placeholder = `{${parameter.key}}`;

      if (!path.includes(placeholder)) {
        throw new Error(
          `Path parameter "${parameter.key}" has no matching placeholder`,
        );
      }

      path = path.replaceAll(
        placeholder,
        encodeURIComponent(parameter.value),
      );
    }

    if (/\{[^}]+\}/.test(path)) {
      throw new Error('Endpoint path contains unresolved parameters');
    }

    const url = new URL(`${environment.baseUrl}${path}`);

    for (const parameter of configuration.queryParameters) {
      if (parameter.enabled) {
        url.searchParams.append(parameter.key, parameter.value);
      }
    }

    return url;
  }

  private buildHeaders(
    configuration: RestRequestConfiguration,
  ): Record<string, string> {
    const headers: Record<string, string> = {};

    for (const header of configuration.headers) {
      if (header.enabled) {
        headers[header.key] = header.value;
      }
    }

    return headers;
  }

  private applyAuthentication(
    url: URL,
    headers: Record<string, string>,
    configuration: RestRequestConfiguration,
    credential: CredentialValue | null,
  ): void {
    const { authentication } = configuration;

    if (authentication.type === AuthenticationType.NONE) {
      if (credential) {
        throw new Error('Unexpected credential provided');
      }

      return;
    }

    if (!credential) {
      throw new Error('Authentication credential is required');
    }

    switch (authentication.type) {
      case AuthenticationType.BEARER:
        if (credential.type !== CredentialType.BEARER) {
          throw new Error('Invalid bearer credential');
        }

        this.setHeader(headers, 'Authorization', `Bearer ${credential.token}`);
        return;

      case AuthenticationType.BASIC:
        if (credential.type !== CredentialType.BASIC) {
          throw new Error('Invalid basic credential');
        }

        this.setHeader(
          headers,
          'Authorization',
          `Basic ${Buffer.from(
            `${credential.username}:${credential.password}`,
          ).toString('base64')}`,
        );
        return;

      case AuthenticationType.API_KEY:
        if (credential.type !== CredentialType.API_KEY) {
          throw new Error('Invalid API key credential');
        }

        if (authentication.location === 'HEADER') {
          this.setHeader(headers, authentication.keyName, credential.value);
        } else {
          url.searchParams.set(authentication.keyName, credential.value);
        }
        return;
    }
  }

  private buildBody(
    body: RequestBody,
    headers: Record<string, string>,
  ): HttpRequest['body'] {
    switch (body.type) {
      case RequestBodyType.NONE:
        return undefined;

      case RequestBodyType.JSON:
        this.setDefaultContentType(headers, 'application/json');
        return body.content;

      case RequestBodyType.FORM_URLENCODED: {
        const form = new URLSearchParams();

        for (const field of body.fields) {
          if (field.enabled) {
            form.append(field.key, field.value);
          }
        }

        this.setDefaultContentType(
          headers,
          'application/x-www-form-urlencoded',
        );
        return form.toString();
      }

      case RequestBodyType.MULTIPART: {
        const form = new FormData();

        for (const field of body.fields) {
          if (field.enabled) {
            form.append(field.key, field.value);
          }
        }

        return form;
      }

      case RequestBodyType.RAW_TEXT:
        this.setDefaultContentType(
          headers,
          body.contentType ?? 'text/plain',
        );
        return body.content;
    }
  }

  private setDefaultContentType(
    headers: Record<string, string>,
    contentType: string,
  ): void {
    if (!this.hasHeader(headers, 'Content-Type')) {
      headers['Content-Type'] = contentType;
    }
  }

  private setHeader(
    headers: Record<string, string>,
    key: string,
    value: string,
  ): void {
    for (const existingKey of Object.keys(headers)) {
      if (existingKey.toLowerCase() === key.toLowerCase()) {
        delete headers[existingKey];
      }
    }

    headers[key] = value;
  }

  private hasHeader(
    headers: Record<string, string>,
    key: string,
  ): boolean {
    return Object.keys(headers).some(
      (existingKey) => existingKey.toLowerCase() === key.toLowerCase(),
    );
  }
}
