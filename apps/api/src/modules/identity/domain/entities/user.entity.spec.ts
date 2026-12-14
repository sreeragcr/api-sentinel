import { describe, expect, it } from 'vitest';

import { Email } from '../value-objects/email.value-object.js';
import { InvalidUserError } from '../errors/invalid-user.error.js';
import { User } from './user.entity.js';

describe('User', () => {
  const email = Email.create('user@example.com');
  const validProps = {
    id: 'user-123',
    email,
    name: 'API Sentinel User',
    passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$hash',
  };

  const createUser = () => User.create(validProps);

  describe('create()', () => {
    it('creates an active user with initialized timestamps', () => {
      const user = createUser();

      expect(user).toBeInstanceOf(User);
      expect(user.id).toBe(validProps.id);
      expect(user.email).toBe(email);
      expect(user.name).toBe(validProps.name);
      expect(user.passwordHash).toBe(validProps.passwordHash);
      expect(user.isActive).toBe(true);
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt.getTime()).toBe(user.createdAt.getTime());
    });

    it('trims the user name', () => {
      const user = User.create({
        ...validProps,
        name: '  API Sentinel User  ',
      });

      expect(user.name).toBe('API Sentinel User');
    });

    it.each([
      ['id', { id: '   ' }],
      ['name', { name: '   ' }],
      ['long name', { name: 'a'.repeat(121) }],
      ['password hash', { passwordHash: '   ' }],
    ])('rejects an invalid %s', (_, override) => {
      expect(() => User.create({ ...validProps, ...override })).toThrow(
        InvalidUserError,
      );
    });
  });

  describe('reconstitute()', () => {
    it('restores all persisted properties without changing them', () => {
      const createdAt = new Date('2026-01-01T10:00:00Z');
      const updatedAt = new Date('2026-01-02T10:00:00Z');

      const user = User.reconstitute({
        ...validProps,
        isActive: false,
        createdAt,
        updatedAt,
      });

      expect(user.id).toBe(validProps.id);
      expect(user.email).toBe(email);
      expect(user.name).toBe(validProps.name);
      expect(user.passwordHash).toBe(validProps.passwordHash);
      expect(user.isActive).toBe(false);
      expect(user.createdAt.getTime()).toBe(createdAt.getTime());
      expect(user.updatedAt.getTime()).toBe(updatedAt.getTime());
    });
  });

  describe('immutable updates', () => {
    it('changes the name while preserving identity and creation data', () => {
      const user = createUser();
      const updated = user.changeName('  Updated User  ');

      expect(updated).not.toBe(user);
      expect(updated.name).toBe('Updated User');
      expect(updated.id).toBe(user.id);
      expect(updated.email).toBe(user.email);
      expect(updated.passwordHash).toBe(user.passwordHash);
      expect(updated.isActive).toBe(user.isActive);
      expect(updated.createdAt.getTime()).toBe(user.createdAt.getTime());
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(user.updatedAt.getTime());
    });

    it('rejects an invalid changed name', () => {
      expect(() => createUser().changeName('   ')).toThrow(
        InvalidUserError,
      );
    });

    it('returns the same instance when the normalized name is unchanged', () => {
      const user = createUser();
      const updated = user.changeName('  API Sentinel User  ');

      expect(updated).toBe(user);
      expect(updated.updatedAt.getTime()).toBe(user.updatedAt.getTime());
    });

    it('changes the password hash while preserving identity and creation data', () => {
      const user = createUser();
      const updated = user.changePasswordHash('new-password-hash');

      expect(updated).not.toBe(user);
      expect(updated.passwordHash).toBe('new-password-hash');
      expect(updated.id).toBe(user.id);
      expect(updated.email).toBe(user.email);
      expect(updated.name).toBe(user.name);
      expect(updated.isActive).toBe(user.isActive);
      expect(updated.createdAt.getTime()).toBe(user.createdAt.getTime());
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(user.updatedAt.getTime());
    });

    it('rejects an empty changed password hash', () => {
      expect(() => createUser().changePasswordHash('   ')).toThrow(
        InvalidUserError,
      );
    });

    it('returns the same instance when the password hash is unchanged', () => {
      const user = createUser();
      const updated = user.changePasswordHash(user.passwordHash);

      expect(updated).toBe(user);
      expect(updated.updatedAt.getTime()).toBe(user.updatedAt.getTime());
    });

    it('defensively copies dates during creation and access', () => {
      const user = createUser();
      const createdAt = user.createdAt;
      const updatedAt = user.updatedAt;

      createdAt.setFullYear(1999);
      updatedAt.setFullYear(1999);

      expect(user.createdAt.getFullYear()).not.toBe(1999);
      expect(user.updatedAt.getFullYear()).not.toBe(1999);
    });

    it('defensively copies dates during reconstitution', () => {
      const createdAt = new Date('2026-01-01T10:00:00Z');
      const updatedAt = new Date('2026-01-02T10:00:00Z');
      const user = User.reconstitute({
        ...validProps,
        isActive: true,
        createdAt,
        updatedAt,
      });

      createdAt.setFullYear(1999);
      updatedAt.setFullYear(1999);
      const returnedCreatedAt = user.createdAt;
      const returnedUpdatedAt = user.updatedAt;
      returnedCreatedAt.setFullYear(2000);
      returnedUpdatedAt.setFullYear(2000);

      expect(user.createdAt.getFullYear()).toBe(2026);
      expect(user.updatedAt.getFullYear()).toBe(2026);
    });
  });

  describe('activation state', () => {
    it('deactivates an active user immutably', () => {
      const user = createUser();
      const updated = user.deactivate();

      expect(updated).not.toBe(user);
      expect(updated.isActive).toBe(false);
      expect(updated.id).toBe(user.id);
      expect(updated.email).toBe(user.email);
      expect(updated.createdAt.getTime()).toBe(user.createdAt.getTime());
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(user.updatedAt.getTime());
    });

    it('returns the same instance when deactivation is already applied', () => {
      const user = createUser().deactivate();

      expect(user.deactivate()).toBe(user);
    });

    it('activates an inactive user immutably', () => {
      const user = createUser().deactivate();
      const updated = user.activate();

      expect(updated).not.toBe(user);
      expect(updated.isActive).toBe(true);
      expect(updated.id).toBe(user.id);
      expect(updated.email).toBe(user.email);
      expect(updated.createdAt.getTime()).toBe(user.createdAt.getTime());
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(user.updatedAt.getTime());
    });

    it('returns the same instance when activation is already applied', () => {
      const user = createUser();

      expect(user.activate()).toBe(user);
    });
  });
});
