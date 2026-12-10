
import { Injectable } from '@nestjs/common';
import { isIP } from 'node:net';
import {
  Client,
  buildConnector,
  fetch,
} from 'undici';

import {
  HttpClientPort,
  HttpRequest,
  HttpResponse,
} from '../../application/ports/http-client.port.js';

import {
  OutboundDestinationValidatorService,
} from './outbound-destination-validator.service.js';

@Injectable()
export class FetchHttpClientAdapter implements HttpClientPort {
  constructor(
    private readonly destinationValidator: OutboundDestinationValidatorService,
  ) {}

  async execute(request: HttpRequest): Promise<HttpResponse> {
    // 1. Validate the URL and resolve its public IP address.
    const destination = await this.destinationValidator.validate(
      request.url,
    );

    const controller = new AbortController();
    const startTime = performance.now();

    const timeout = setTimeout(
      () => controller.abort(),
      request.timeoutMs,
    );

    // 2. Build a connector that pins the socket to the validated IP.
    const connector = buildConnector({
      allowH2: false,
    });

    const client = new Client(destination.url.origin, {
      pipelining: 0,
      maxCachedSessions: 0,

      connect: (options, callback) => {
        return connector(
          {
            ...options,

            // Connect to the IP address validated by our service.
            hostname: destination.address,

            // Preserve the original hostname for TLS SNI and
            // certificate hostname verification.
            servername:
              isIP(destination.hostname) === 0
                ? destination.hostname
                : undefined,
          },
          callback,
        );
      },
    });

    try {
      // 3. Use Undici fetch with the pinned client.
      // Manual redirects prevent an automatic request to an
      // unvalidated destination.
      const response = await fetch(destination.url, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        signal: controller.signal,
        redirect: 'manual',
        dispatcher: client,
      });

      const body = await response.text();
      const durationMs = Math.round(
        performance.now() - startTime,
      );

      const headers: Record<string, string> = {};

      response.headers.forEach((value, key) => {
        headers[key] = value;
      });

      return {
        statusCode: response.status,
        headers,
        body,
        durationMs,
      };
    } finally {
      clearTimeout(timeout);
      await client.close();
    }
  }
}
