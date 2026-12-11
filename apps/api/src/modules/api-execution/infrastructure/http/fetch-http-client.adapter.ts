import { Injectable } from '@nestjs/common';
import { isIP } from 'node:net';
import { Client, buildConnector, fetch } from 'undici';

import {
  HttpClientPort,
  HttpRequest,
  HttpResponse,
} from '../../application/ports/http-client.port.js';

import { OutboundDestinationValidatorService } from './outbound-destination-validator.service.js';

@Injectable()
export class FetchHttpClientAdapter implements HttpClientPort {
  static readonly MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
  constructor(
    private readonly destinationValidator: OutboundDestinationValidatorService,
  ) {}

  async execute(request: HttpRequest): Promise<HttpResponse> {
    const controller = new AbortController();
    const startTime = performance.now();
    let client: Client | undefined;
    let timeoutReject!: (error: Error) => void;
    const timeoutError = new Error('HTTP request timed out');
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutReject = reject;
    });
    const timeout = setTimeout(() => {
      controller.abort();
      timeoutReject(timeoutError);
    }, request.timeoutMs);

    try {
      // The timeout race includes DNS. Node's DNS API has no AbortSignal;
      // a late DNS completion cannot proceed to socket creation.
      const destination = await Promise.race([
        this.destinationValidator.validate(request.url),
        timeoutPromise,
      ]);
      const connector = buildConnector({ allowH2: false });
      client = new Client(destination.url.origin, {
        pipelining: 0,
        maxCachedSessions: 0,
        connect: (options, callback) =>
          connector(
            {
              ...options,
              hostname: destination.address,
              servername:
                isIP(destination.hostname) === 0
                  ? destination.hostname
                  : undefined,
            },
            callback,
          ),
      });

      // 3. Use Undici fetch with the pinned client.
      // Manual redirects prevent an automatic request to an
      // unvalidated destination.
      const response = await Promise.race([
        fetch(destination.url, {
          method: request.method,
          headers: request.headers,
          body: request.body,
          signal: controller.signal,
          redirect: 'manual',
          dispatcher: client,
        }),
        timeoutPromise,
      ]);

      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (reader) {
        try {
          while (true) {
            const { done, value } = await Promise.race([
              reader.read(),
              timeoutPromise,
            ]);
            if (done) break;
            size += value.byteLength;
            if (size > FetchHttpClientAdapter.MAX_RESPONSE_BYTES) {
              await reader.cancel();
              throw new Error(
                'HTTP response exceeded the maximum allowed size',
              );
            }
            chunks.push(value);
          }
        } finally {
          reader.releaseLock();
        }
      }
      const body = Buffer.concat(chunks).toString('utf8');
      const durationMs = Math.round(performance.now() - startTime);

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
      if (client) await client.close().catch(() => client?.destroy());
    }
  }
}
