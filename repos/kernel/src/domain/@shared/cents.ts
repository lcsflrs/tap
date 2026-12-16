import { ValueObject } from './value-object';

export class Cents implements ValueObject {
  private readonly _value: number;

  constructor(value: number) {
    this._value = value;
  }

  get value(): number {
    return this._value;
  }

  equals(other: this): boolean {
    return this._value === other._value;
  }

  static create(value: number): Cents {
    return new Cents(value);
  }

  toJSON(): number {
    return this._value;
  }

  static fromJSON(value: number): Cents {
    return new Cents(value);
  }

  add(other: Cents): Cents {
    return new Cents(this._value + other._value);
  }

  subtract(other: Cents): Cents {
    return new Cents(this._value - other._value);
  }
}
