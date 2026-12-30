export { ok, err, Result, ResultAsync } from 'neverthrow';
export interface DomainError<Code extends string = string> {
  readonly code: Code;
  readonly message: string;
}
export abstract class ValueObject<T extends string | number | boolean> {
  protected constructor(readonly value: T) {}
  equals(other: this): boolean {
    return this.constructor === other.constructor && this.value === other.value;
  }
}
