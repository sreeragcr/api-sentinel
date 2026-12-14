import { InvalidEmailError } from '../errors/invalid-email.error.js';

const MAX_EMAIL_LENGTH = 255;
const LOCAL_PART = "[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+";
const DOMAIN_LABEL = '[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?';
const PRACTICAL_EMAIL_PATTERN = new RegExp(
  `^${LOCAL_PART}(?:\\.${LOCAL_PART})*@${DOMAIN_LABEL}(?:\\.${DOMAIN_LABEL})+$`,
);

export class Email {
  private constructor(public readonly value: string) {}

  static create(value: string): Email {
    if (typeof value !== 'string') {
      throw new InvalidEmailError('Email must be a string');
    }

    return new Email(this.validate(value.trim().toLowerCase()));
  }

  static reconstitute(value: string): Email {
    if (typeof value !== 'string') {
      throw new InvalidEmailError('Email must be a string');
    }

    if (value !== value.trim() || value !== value.toLowerCase()) {
      throw new InvalidEmailError(
        'Reconstituted email must be canonical',
      );
    }

    return new Email(this.validate(value));
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }

  private static validate(value: string): string {
    if (!value) {
      throw new InvalidEmailError('Email must not be empty');
    }

    if (value.length > MAX_EMAIL_LENGTH) {
      throw new InvalidEmailError(
        'Email must not exceed 255 characters',
      );
    }

    if (!PRACTICAL_EMAIL_PATTERN.test(value)) {
      throw new InvalidEmailError('Invalid email format');
    }

    return value;
  }
}
