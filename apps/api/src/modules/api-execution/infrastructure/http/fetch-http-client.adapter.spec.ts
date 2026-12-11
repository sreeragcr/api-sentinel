import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  buildConnector: vi.fn(),
  clientClose: vi.fn(),
  clientDestroy: vi.fn(),
  connector: vi.fn(),
}));

vi.mock('undici', () => ({
  Client: vi.fn(
    class ClientMock {
      close = mocks.clientClose;
      destroy = mocks.clientDestroy;
    },
  ),
  buildConnector: mocks.buildConnector,
  fetch: mocks.fetch,
}));

import { FetchHttpClientAdapter } from './fetch-http-client.adapter.js';
import type { OutboundDestinationValidatorService } from './outbound-destination-validator.service.js';
import type { HttpRequest } from '../../application/ports/http-client.port.js';

const request: HttpRequest = {
  url: 'https://api.example.com/path',
  method: 'GET',
  headers: {},
  timeoutMs: 5000,
};
const destination = {
  url: new URL(request.url),
  hostname: 'api.example.com',
  address: '93.184.216.34',
  family: 4 as const,
};

describe('FetchHttpClientAdapter', () => {
  let adapter: FetchHttpClientAdapter;
  let validate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.buildConnector.mockReturnValue(mocks.connector);
    mocks.clientClose.mockResolvedValue(undefined);
    validate = vi.fn().mockResolvedValue(destination);
    adapter = new FetchHttpClientAdapter({
      validate,
    } as unknown as OutboundDestinationValidatorService);
  });

  it('pins the socket to the validated IP and supplies the original TLS identity', async () => {
    mocks.fetch.mockResolvedValue(new Response('ok', { status: 200 }));
    await adapter.execute(request);
    const clientOptions = vi.mocked((await import('undici')).Client).mock
      .calls[0]?.[1] as {
      connect: (options: object, callback: () => void) => unknown;
    };
    clientOptions.connect(
      { hostname: 'api.example.com', protocol: 'https:', port: 443 },
      vi.fn(),
    );
    expect(mocks.connector).toHaveBeenCalledWith(
      expect.objectContaining({
        hostname: '93.184.216.34',
        servername: 'api.example.com',
      }),
      expect.any(Function),
    );
  });

  it('disables redirects and returns response metadata', async () => {
    mocks.fetch.mockResolvedValue(
      new Response('ok', {
        status: 201,
        headers: { 'content-type': 'text/plain' },
      }),
    );
    const result = await adapter.execute(request);
    expect(mocks.fetch).toHaveBeenCalledWith(
      destination.url,
      expect.objectContaining({ redirect: 'manual' }),
    );
    expect(result.statusCode).toBe(201);
    expect(result.body).toBe('ok');
    expect(result.headers['content-type']).toBe('text/plain');
  });

  it('rejects oversized response bodies and closes the dispatcher', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          new Uint8Array(FetchHttpClientAdapter.MAX_RESPONSE_BYTES + 1),
        );
        controller.close();
      },
    });
    mocks.fetch.mockResolvedValue(new Response(body, { status: 200 }));
    await expect(adapter.execute(request)).rejects.toThrow(
      'HTTP response exceeded',
    );
    expect(mocks.clientClose).toHaveBeenCalled();
  });

  it('cleans up the dispatcher when transport fails', async () => {
    mocks.fetch.mockRejectedValue(new Error('socket error'));
    await expect(adapter.execute(request)).rejects.toThrow('socket error');
    expect(mocks.clientClose).toHaveBeenCalled();
  });

  it('applies the execution timeout while destination validation is pending', async () => {
    validate.mockReturnValue(new Promise(() => undefined));
    await expect(adapter.execute({ ...request, timeoutMs: 1 })).rejects.toThrow(
      'HTTP request timed out',
    );
    expect(mocks.buildConnector).not.toHaveBeenCalled();
  });
});
