import type { SinonStub } from 'sinon';

type TestFunction = (...args: never) => unknown;

export function catchErr<E extends Error = Error>(
  promiseFn: TestFunction,
  context?: unknown,
): (...args: unknown[]) => Promise<E> {
  return async (...args) => {
    try {
      await Reflect.apply(promiseFn, context, args);
    } catch (err) {
      return err as E;
    }
    throw new Error('Expected an error, but none was thrown.');
  };
}

export function catchErrSync<E extends Error = Error>(fn: TestFunction, context?: unknown): (...args: unknown[]) => E {
  return (...args) => {
    try {
      Reflect.apply(fn, context, args);
    } catch (err) {
      return err as E;
    }
    throw new Error('Expected an error, but none was thrown.');
  };
}

export const preventStubsToBeCalledUnexpectedly = (stubs: SinonStub[]) => {
  for (const stub of stubs) {
    stub.rejects(
      new Error(
        `Unexpected call to stub "${stub.toString()}" (whether because it should not have been called OR called with wrong arguments)`,
      ),
    );
  }
};
