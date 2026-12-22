/// <reference types="chai" />

declare namespace Chai {
  interface Assertion {
    deepEqualArray(expectedArray: unknown): Assertion;
    deepEqualInstance(expectedInstance: unknown): Assertion;
    deepEqualInstanceOmitting(expectedInstance: unknown, omittedAttributes: string[]): Assertion;
    equalWithGetter(expectElement: unknown): Assertion;
    exactlyContain(expectElements: unknown): Assertion;
    exactlyContainInOrder(expectElements: unknown): Assertion;
  }
}
