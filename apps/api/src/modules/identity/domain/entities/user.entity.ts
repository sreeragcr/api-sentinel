import { Email } from '../value-objects/email.value-object.js';
import { InvalidUserError } from '../errors/invalid-user.error.js';

export interface UserProps {
  id: string;
  email: Email;
  name: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class User {
  private readonly _createdAt: Date;
  private readonly _updatedAt: Date;

  private constructor(
    public readonly id: string,
    public readonly email: Email,
    public readonly name: string,
    public readonly passwordHash: string,
    public readonly isActive: boolean,
    createdAt: Date,
    updatedAt: Date,
  ) {
    this._createdAt = new Date(createdAt);
    this._updatedAt = new Date(updatedAt);
  }

  get createdAt(): Date {
    return new Date(this._createdAt);
  }

  get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  static create(props: {
    id: string;
    email: Email;
    name: string;
    passwordHash: string;
  }): User {
    const id = props.id.trim();
    const name = props.name.trim();

    this.validateIdentity(id);
    this.validateName(name);
    this.validatePasswordHash(props.passwordHash);

    const now = new Date();

    return new User(
      id,
      props.email,
      name,
      props.passwordHash,
      true,
      now,
      now,
    );
  }

  static reconstitute(props: UserProps): User {
    return new User(
      props.id,
      props.email,
      props.name,
      props.passwordHash,
      props.isActive,
      props.createdAt,
      props.updatedAt,
    );
  }

  changeName(name: string): User {
    const normalizedName = name.trim();
    User.validateName(normalizedName);

    if (normalizedName === this.name) {
      return this;
    }

    return new User(
      this.id,
      this.email,
      normalizedName,
      this.passwordHash,
      this.isActive,
      this.createdAt,
      new Date(),
    );
  }

  changePasswordHash(passwordHash: string): User {
    User.validatePasswordHash(passwordHash);

    if (passwordHash === this.passwordHash) {
      return this;
    }

    return new User(
      this.id,
      this.email,
      this.name,
      passwordHash,
      this.isActive,
      this.createdAt,
      new Date(),
    );
  }

  activate(): User {
    if (this.isActive) {
      return this;
    }

    return new User(
      this.id,
      this.email,
      this.name,
      this.passwordHash,
      true,
      this.createdAt,
      new Date(),
    );
  }

  deactivate(): User {
    if (!this.isActive) {
      return this;
    }

    return new User(
      this.id,
      this.email,
      this.name,
      this.passwordHash,
      false,
      this.createdAt,
      new Date(),
    );
  }

  private static validateIdentity(id: string): void {
    if (!id) {
      throw new InvalidUserError('Invalid user ID');
    }
  }

  private static validateName(name: string): void {
    if (!name || name.length > 120) {
      throw new InvalidUserError(
        'User name must contain between 1 and 120 characters',
      );
    }
  }

  private static validatePasswordHash(passwordHash: string): void {
    if (!passwordHash.trim()) {
      throw new InvalidUserError('Password hash cannot be empty');
    }
  }
}
