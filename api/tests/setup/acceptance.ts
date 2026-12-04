import nock from 'nock';
import { afterAll, beforeAll } from 'vitest';

import { flushSpans, isOpenTelemetryEnabled, otlpExporterHost } from './open-telemetry.ts';

if (isOpenTelemetryEnabled) {
  beforeAll(() => {
    nock.enableNetConnect(otlpExporterHost);
  });

  afterAll(flushSpans);
}
