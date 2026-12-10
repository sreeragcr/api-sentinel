
import { Injectable } from '@nestjs/common';
import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';

export class UnsafeOutboundDestinationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'UnsafeOutboundDestinationError';
    }
}

export interface ValidatedOutboundDestination {
    url: URL;
    hostname: string;
    address: string;
    family: 4 | 6;
}

const internalHostnames = [
    'localhost',
    '.localhost',
    '.local',
    '.internal',
    '.test',
    '.invalid',
    '.example',
    '.home.arpa',
];

@Injectable()
export class OutboundDestinationValidatorService {
    async validate(
        input: string,
    ): Promise<ValidatedOutboundDestination> {
        // 1. Parse the destination URL.
        let url: URL;

        try {
            url = new URL(input);
        } catch {
            throw new UnsafeOutboundDestinationError(
                'Invalid destination URL',
            );
        }

        // 2. Allow only HTTP and HTTPS.
        if (
            url.protocol !== 'http:' &&
            url.protocol !== 'https:'
        ) {
            throw new UnsafeOutboundDestinationError(
                'Only HTTP and HTTPS destinations are allowed',
            );
        }

        // 3. Reject credentials embedded in the URL.
        if (url.username || url.password) {
            throw new UnsafeOutboundDestinationError(
                'Destination URLs must not contain credentials',
            );
        }

        // 4. Normalize the hostname.
        const hostname = url.hostname
            .replace(/^\[|\]$/g, '')
            .toLowerCase()
            .replace(/\.$/, '');

        if (!hostname) {
            throw new UnsafeOutboundDestinationError(
                'Destination hostname is required',
            );
        }

        // 5. Reject internal hostnames.
        const isInternalHostname = internalHostnames.some(
            (entry) => {
                if (entry.startsWith('.')) {
                    return hostname.endsWith(entry);
                }

                return hostname === entry;
            },
        );

        if (isInternalHostname) {
            throw new UnsafeOutboundDestinationError(
                'Internal hostnames are not allowed',
            );
        }

        // 6. Identify whether the hostname is an IP literal.
        const literalFamily = ipaddr.isValid(hostname)
            ? ipaddr.parse(hostname).kind() === 'ipv4'
                ? 4
                : 6
            : 0;

        // Reject single-label hostnames.
        if (
            literalFamily === 0 &&
            !hostname.includes('.')
        ) {
            throw new UnsafeOutboundDestinationError(
                'Single-label hostnames are not allowed',
            );
        }

        // 7. Resolve the hostname into IP addresses.
        let addresses: Array<{
            address: string;
            family: number;
        }>;

        if (literalFamily !== 0) {
            addresses = [
                {
                    address: hostname,
                    family: literalFamily,
                },
            ];
        } else {
            try {
                addresses = await lookup(hostname, {
                    all: true,
                    verbatim: true,
                });
            } catch {
                throw new UnsafeOutboundDestinationError(
                    'Destination hostname could not be resolved',
                );
            }
        }

        if (addresses.length === 0) {
            throw new UnsafeOutboundDestinationError(
                'Destination hostname has no IP addresses',
            );
        }

        // 8. Validate every resolved IP address.
        // Reject the entire hostname if even one address is unsafe.
        for (const entry of addresses) {
            if (
                !this.isPublicAddress(
                    entry.address,
                    entry.family,
                )
            ) {
                throw new UnsafeOutboundDestinationError(
                    'Destination resolves to a restricted IP address',
                );
            }
        }

        // 9. Select the first validated IP address.
        const selected = addresses[0];

        return {
            url,
            hostname,
            address: selected.address,
            family: selected.family as 4 | 6,
        };
    }

    private isPublicAddress(
        address: string,
        family: number,
    ): boolean {
        try {
            // Parse and classify the IP address.
            const parsedAddress = ipaddr.parse(address);

            // Ensure the IP family matches the DNS result.
            if (
                (family === 4 && parsedAddress.kind() !== 'ipv4') ||
                (family === 6 && parsedAddress.kind() !== 'ipv6')
            ) {
                return false;
            }

            // Explicitly reject IPv4-mapped IPv6 addresses.
            if (parsedAddress.kind() === 'ipv6') {
                const ipv6Address = parsedAddress as ipaddr.IPv6;

                if (ipv6Address.isIPv4MappedAddress()) {
                    return false;
                }
            }

            // Accept only addresses classified as unicast.
            return parsedAddress.range() === 'unicast';
        } catch {
            // Reject malformed or unsupported addresses.
            return false;
        }
    }
}
