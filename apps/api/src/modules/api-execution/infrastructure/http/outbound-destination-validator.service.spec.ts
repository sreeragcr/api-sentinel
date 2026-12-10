
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  LookupAddress,
  LookupAllOptions,
} from 'node:dns';
import { lookup } from 'node:dns/promises';

import {
  OutboundDestinationValidatorService,
  UnsafeOutboundDestinationError,
} from './outbound-destination-validator.service.js';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(),
}));

type LookupAll = (
  hostname: string,
  options: LookupAllOptions,
) => Promise<LookupAddress[]>;

describe('OutboundDestinationValidatorService', () => {
  let validator: OutboundDestinationValidatorService;

  const mockLookupAddresses = (addresses: LookupAddress[]) => {
    vi.mocked(lookup as LookupAll).mockResolvedValue(addresses);
  };

  beforeEach(() => {
    validator = new OutboundDestinationValidatorService();
    vi.mocked(lookup).mockReset();
  });

  describe('URL validation', () => {
    it('accepts a valid public HTTPS URL', async () => {
      mockLookupAddresses([
        { address: '93.184.216.34', family: 4 },
      ]);

      const result = await validator.validate(
        'https://example.com/users',
      );

      expect(result.url.href).toBe(
        'https://example.com/users',
      );
      expect(result.hostname).toBe('example.com');
      expect(result.address).toBe('93.184.216.34');
      expect(result.family).toBe(4);
    });

    it('accepts a valid public HTTP URL', async () => {
      mockLookupAddresses([
        { address: '93.184.216.34', family: 4 },
      ]);

      const result = await validator.validate(
        'http://example.com',
      );

      expect(result.url.protocol).toBe('http:');
    });

    it('rejects an invalid URL', async () => {
      await expect(
        validator.validate('not-a-valid-url'),
      ).rejects.toThrow(
        'Invalid destination URL',
      );
    });

    it('rejects unsupported URL protocols', async () => {
      await expect(
        validator.validate('ftp://example.com'),
      ).rejects.toThrow(
        'Only HTTP and HTTPS destinations are allowed',
      );
    });

    it('rejects credentials embedded in the URL', async () => {
      await expect(
        validator.validate(
          'https://user:password@example.com',
        ),
      ).rejects.toThrow(
        'Destination URLs must not contain credentials',
      );
    });

    it('normalizes the hostname to lowercase', async () => {
      mockLookupAddresses([
        { address: '93.184.216.34', family: 4 },
      ]);

      const result = await validator.validate(
        'https://EXAMPLE.COM',
      );

      expect(result.hostname).toBe('example.com');
    });

    it('removes a trailing dot from the hostname', async () => {
      mockLookupAddresses([
        { address: '93.184.216.34', family: 4 },
      ]);

      const result = await validator.validate(
        'https://example.com.',
      );

      expect(result.hostname).toBe('example.com');
    });
  });

  describe('Hostname validation', () => {
    it.each([
      'http://localhost',
      'http://test.localhost',
      'http://database.local',
      'http://service.internal',
      'http://my-service.test',
      'http://service.invalid',
      'http://service.example',
      'http://router.home.arpa',
    ])('rejects internal hostname: %s', async (url) => {
      await expect(
        validator.validate(url),
      ).rejects.toThrow(
        'Internal hostnames are not allowed',
      );
    });

    it('rejects single-label hostnames', async () => {
      await expect(
        validator.validate('http://database'),
      ).rejects.toThrow(
        'Single-label hostnames are not allowed',
      );
    });
  });

  describe('DNS resolution', () => {
    it('rejects hostnames that cannot be resolved', async () => {
      vi.mocked(lookup).mockRejectedValue(
        new Error('DNS lookup failed'),
      );

      await expect(
        validator.validate('https://example.com'),
      ).rejects.toThrow(
        'Destination hostname could not be resolved',
      );
    });

    it('rejects hostnames with no resolved addresses', async () => {
      mockLookupAddresses([]);

      await expect(
        validator.validate('https://example.com'),
      ).rejects.toThrow(
        'Destination hostname has no IP addresses',
      );
    });

    it('rejects a hostname if any resolved address is restricted', async () => {
      mockLookupAddresses([
        { address: '93.184.216.34', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ]);

      await expect(
        validator.validate('https://example.com'),
      ).rejects.toThrow(
        'Destination resolves to a restricted IP address',
      );
    });

    it('uses the first address after validating all resolved addresses', async () => {
      mockLookupAddresses([
        { address: '93.184.216.34', family: 4 },
        { address: '1.1.1.1', family: 4 },
      ]);

      const result = await validator.validate(
        'https://example.com',
      );

      expect(result.address).toBe('93.184.216.34');
    });
  });

  describe('IPv4 validation', () => {
    it.each([
      '0.0.0.0',
      '10.0.0.1',
      '100.64.0.1',
      '127.0.0.1',
      '169.254.1.1',
      '172.16.0.1',
      '192.168.1.1',
      '198.18.0.1',
      '224.0.0.1',
      '240.0.0.1',
    ])('rejects restricted IPv4 address: %s', async (address) => {
      await expect(
        validator.validate(`http://${address}`),
      ).rejects.toThrow(
        'Destination resolves to a restricted IP address',
      );
    });

    it('accepts a public IPv4 literal without DNS lookup', async () => {
      const result = await validator.validate(
        'https://93.184.216.34',
      );

      expect(result.address).toBe('93.184.216.34');
      expect(result.family).toBe(4);
      expect(lookup).not.toHaveBeenCalled();
    });
  });

  describe('IPv6 validation', () => {
    it.each([
      '::',
      '::1',
      '100::1',
      '2001:db8::1',
      'fc00::1',
      'fe80::1',
      'ff02::1',
      '::ffff:8.8.8.8',
    ])('rejects restricted IPv6 address: %s', async (address) => {
      await expect(
        validator.validate(`http://[${address}]`),
      ).rejects.toThrow(
        'Destination resolves to a restricted IP address',
      );
    });

    it('accepts a public IPv6 literal', async () => {
      const result = await validator.validate(
        'https://[2606:4700:4700::1111]',
      );

      expect(result.family).toBe(6);
      expect(result.address).toBe('2606:4700:4700::1111');
      expect(lookup).not.toHaveBeenCalled();
    });
  });
});
