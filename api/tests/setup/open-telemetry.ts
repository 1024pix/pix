import Hapi, { type Server, type ServerInjectOptions } from '@hapi/hapi';
import { context, type ProxyTracerProvider, SpanKind, trace } from '@opentelemetry/api';
import type { TracerProvider as SdkTracerProvider } from '@opentelemetry/sdk-trace';

import { initializeOpenTelemetry } from '../../src/shared/infrastructure/open-telemetry/initialize-open-telemetry.js';

// Opt-in tracing of the acceptance suite (`OTEL_TESTS=true`): every `server.inject()` becomes
// a SERVER span exported to the OTLP endpoint.
//
// This is a plain module, not a setup file, so that it is evaluated once per worker: a setup
// file is re-executed before every test file, which would re-initialize the SDK and wrap
// `inject` once more each time.
export const isOpenTelemetryEnabled = process.env.OTEL_TESTS === 'true';

export const otlpExporterHost = new URL(process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? 'http://localhost:4318').host;

export async function flushSpans() {
  const provider = (trace.getTracerProvider() as ProxyTracerProvider).getDelegate() as SdkTracerProvider;
  await provider.forceFlush();
}

if (isOpenTelemetryEnabled) {
  initializeOpenTelemetry('pix-api-test', { forceDataExport: true });

  const tracer = trace.getTracer('pix-api-test');

  const serverPrototype = Object.getPrototypeOf(Hapi.server()) as Server;
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const originalInject = serverPrototype.inject;

  serverPrototype.inject = async function <Result>(this: Server, options: string | ServerInjectOptions) {
    const { method = 'GET', url } = typeof options === 'string' ? { url: options } : options;
    const path = typeof url === 'string' ? url : url.pathname;
    const span = tracer.startSpan(`${method.toUpperCase()} ${path}`, { kind: SpanKind.SERVER });
    try {
      const response = await context.with(trace.setSpan(context.active(), span), () =>
        (originalInject<Result>).call(this, options),
      );
      span.setAttribute('http.response.status_code', response.statusCode);
      return response;
    } finally {
      span.end();
    }
  };
}
