import { describe, expect, it } from 'vitest';

import { InvalidEmailError } from '../errors/invalid-email.error.js';
import { Email } from './email.value-object.js';

describe('Email', () => {
  describe('create()', () => {
    it('creates a valid email', () => {
      const email = Email.create('user@example.com');

      expect(email).toBeInstanceOf(Email);
      expect(email.value).toBe('user@example.com');
    });

    it('trims whitespace and normalizes to lowercase', () => {
      const email = Email.create('  User.Name+tag@Example.COM  ');

      expect(email.value).toBe('user.name+tag@example.com');
    });

    it.each(['', '   '])('rejects an empty value: %j', (value) => {
      expect(() => Email.create(value)).toThrow(InvalidEmailError);
    });

    it.each([
      'plain-address',
      '@example.com',
      'user@',
      'user@example',
      'user name@example.com',
      'user@@example.com',
      '.user@example.com',
      'user.@example.com',
      'user..name@example.com',
      'user@-example.com',
      'user@example-.com',
      'user@example..com',
      'user@.example.com',
      'user@example.com.',
      'usér@example.com',
    ])('rejects an invalid email format: %s', (value) => {
      expect(() => Email.create(value)).toThrow(InvalidEmailError);
    });

    it('preserves valid plus-addressing', () => {
      const email = Email.create('user+tag@example.com');

      expect(email.value).toBe('user+tag@example.com');
    });

    it('rejects an email longer than 255 characters', () => {
      const value = `${'a'.repeat(244)}@example.com`;

      expect(value.length).toBeGreaterThan(255);
      expect(() => Email.create(value)).toThrow(InvalidEmailError);
    });

    it('accepts a valid email exactly 255 characters long', () => {
      const domain = 'example.com';
      const value = `${'a'.repeat(243)}@${domain}`;

      expect(value.length).toBe(255);
      expect(Email.create(value).value).toBe(value);
    });

    it.each([null, undefined, 123, {}, []])(
      'rejects non-string runtime input: %j',
      (value) => {
        expect(() => Email.create(value as never)).toThrow(
          InvalidEmailError,
        );
      },
    );
  });

  describe('reconstitute()', () => {
    it('reconstitutes a valid canonical email', () => {
      const email = Email.reconstitute('user@example.com');

      expect(email.value).toBe('user@example.com');
    });

    it.each([' User@example.com', 'user@example.com ', 'User@example.com'])(
      'rejects a non-canonical persisted value: %s',
      (value) => {
        expect(() => Email.reconstitute(value)).toThrow(
          InvalidEmailError,
        );
      },
    );

    it.each([null, undefined, 123, {}, []])(
      'rejects non-string persisted input: %j',
      (value) => {
        expect(() => Email.reconstitute(value as never)).toThrow(
          InvalidEmailError,
        );
      },
    );
  });

  describe('equals()', () => {
    it('compares email values', () => {
      const first = Email.create('User@example.com');
      const equal = Email.reconstitute('user@example.com');
      const different = Email.create('other@example.com');

      expect(first.equals(equal)).toBe(true);
      expect(first.equals(different)).toBe(false);
    });
  });
});
