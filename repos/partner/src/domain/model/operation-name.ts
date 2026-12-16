import { ValueObject } from '@tap/kernel/domain';

export class OperationName implements ValueObject {
  private constructor(private readonly _value: string) {}

  static create(value: string): OperationName {
    if (!value || value.trim() === '') {
      throw new Error('Operation name is required');
    }

    return new OperationName(value);
  }

  static fromJSON(value: string): OperationName {
    return OperationName.create(value);
  }

  get value(): string {
    return this._value;
  }

  equals(other: this): boolean {
    return this._value === other._value;
  }

  toJSON(): string {
    return this._value;
  }
}
