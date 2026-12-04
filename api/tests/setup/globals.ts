import * as vitest from 'vitest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, it } from 'vitest';

// Vitest runs with `globals: false`: we inject only the globals the suite actually relies
// on, so that `expect` always resolves to the chai import present in the test file and can
// never silently fall back to Vitest's own `expect`.
Object.assign(globalThis, {
  describe,
  context: describe, // `context` is Mocha's alias for `describe`
  it,
  beforeEach,
  afterEach,
  beforeAll,
  afterAll,
});

declare global {
  const describe: typeof vitest.describe;
  const context: typeof vitest.describe;
  const it: typeof vitest.it;
  const beforeEach: typeof vitest.beforeEach;
  const afterEach: typeof vitest.afterEach;
  const beforeAll: typeof vitest.beforeAll;
  const afterAll: typeof vitest.afterAll;
}
