import { describe, expect, it } from 'vitest';

import { isValidUuid } from './uuid.util.js';

describe('isValidUuid', () => {
  it('accepts RFC 4122 UUIDs without imposing a version beyond the identity format', () => {
    expect(isValidUuid('11111111-1111-4111-8111-111111111111')).toBe(true);
    expect(isValidUuid('11111111-1111-5111-8111-111111111111')).toBe(true);
  });

  it.each([undefined, null, '', ' ', 'user-123', '11111111-1111-4111-8111-11111111111', '11111111-1111-6111-8111-111111111111', 42])(
    'rejects invalid identity %p',
    (value) => expect(isValidUuid(value)).toBe(false),
  );
});
