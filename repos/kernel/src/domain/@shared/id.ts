import { randomUUID } from 'node:crypto';
import { ValueObject } from './value-object';

export class Id implements ValueObject {
  private readonly value: string;

  constructor(value: string) {
    this.value = value;
    this.validate();
  }

  static create(value: string): Id {
    return new Id(value);
  }

  static generate(): Id {
    return new Id(randomUUID());
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: this): boolean {
    return this.value === other.value;
  }

  validate(): void {
    if (!this.value || this.value.trim() === '') {
      throw new Error('Id cannot be empty');
    }
  }
}
