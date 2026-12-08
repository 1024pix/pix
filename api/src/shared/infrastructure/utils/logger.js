import { logs, SeverityNumber } from '@opentelemetry/api-logs';
import pino from 'pino';
import pretty from 'pino-pretty';

import { config } from '../../../../config/config.js';
import { CORRELATION_METADATA, getCorrelationInfo } from '../execution-context-manager.js';
import { tracing } from '../open-telemetry/helpers.js';

const { logging } = config;

let prettyPrint;
if (logging.logForHumans) {
  const omitDay = 'HH:MM:ss';
  prettyPrint = pretty({
    sync: true,
    colorize: true,
    translateTime: omitDay,
    ignore: 'pid,hostname',
    messageFormat: logging.logForHumansCompactFormat ? messageFormatCompact : undefined,
    hideObject: logging.logForHumansCompactFormat,
  });
}

export const loggerPino = pino(
  {
    level: logging.logLevel,
    redact: ['req.headers.authorization'],
    enabled: logging.enabled,
  },
  prettyPrint,
);

const OTEL_SEVERITY_NUMBER_BY_LEVEL = {
  trace: SeverityNumber.TRACE,
  debug: SeverityNumber.DEBUG,
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
  fatal: SeverityNumber.FATAL,
};

function isPrimitiveAttributeValue(value) {
  return ['string', 'number', 'boolean'].includes(typeof value);
}

/**
 * OpenTelemetry log attributes only accept primitives or arrays of primitives:
 * nested objects are flattened into dot-separated keys, nil values are dropped,
 * and anything else is serialized as JSON.
 */
function flattenOtelAttributes(object, prefix = '') {
  return Object.entries(object).flatMap(([key, value]) => {
    if (value === null || value === undefined) return [];
    if (value instanceof Error) {
      return flattenOtelAttributes(pino.stdSerializers.err(value), `${prefix}error.`);
    }
    const attributeKey = `${prefix}${key}`;
    if (isPrimitiveAttributeValue(value)) return [[attributeKey, value]];
    if (value instanceof Date) return [[attributeKey, value.toISOString()]];
    if (Array.isArray(value)) {
      return [[attributeKey, value.every(isPrimitiveAttributeValue) ? value : JSON.stringify(value)]];
    }
    if (typeof value === 'object') return flattenOtelAttributes(value, `${attributeKey}.`);
    return [[attributeKey, String(value)]];
  });
}

function renderMergingObjectForOtelAttributes(mergingObject) {
  if (mergingObject instanceof Error) {
    return Object.fromEntries(flattenOtelAttributes(pino.stdSerializers.err(mergingObject)));
  }
  return Object.fromEntries(flattenOtelAttributes(mergingObject));
}

function emitOtelLogRecord(context, mergingObject, message, extraBindings) {
  const severityNumber = OTEL_SEVERITY_NUMBER_BY_LEVEL[context];
  if (!severityNumber) return;

  // No-op unless OpenTelemetry has been initialized (see initialize-open-telemetry.js), same as the tracing API.
  const otelLogger = logs.getLogger('pix-api-logger');
  if (!otelLogger.enabled()) return;

  const isMergingObjectAMessage = typeof mergingObject === 'string';
  otelLogger.emit({
    severityNumber,
    severityText: context,
    body: isMergingObjectAMessage ? mergingObject : message,
    attributes: {
      ...getCorrelationInfo(),
      ...extraBindings,
      ...(isMergingObjectAMessage ? undefined : renderMergingObjectForOtelAttributes(mergingObject)),
    },
  });
}

function buildLogWrapper(context, mergingObject, message, extraBindings = {}, extraOptions = undefined) {
  const loggerChild = loggerPino.child({ ...getCorrelationInfo(), ...extraBindings }, extraOptions);
  loggerChild[context](mergingObject, message);
  // Same level filtering as stdout, including LOG_DEBUG section overrides.
  if (!loggerChild.isLevelEnabled(context)) return;
  emitOtelLogRecord(context, mergingObject, message, extraBindings);
}

export const logger = tracing.prevent({
  trace: (mergingObject, message) => {
    buildLogWrapper('trace', mergingObject, message);
  },
  debug: (mergingObject, message) => {
    buildLogWrapper('debug', mergingObject, message);
  },
  info: (mergingObject, message) => {
    buildLogWrapper('info', mergingObject, message);
  },
  warn: (mergingObject, message) => {
    buildLogWrapper('warn', mergingObject, message);
  },
  error: (mergingObject, message) => {
    buildLogWrapper('error', mergingObject, message);
  },
  fatal: (mergingObject, message) => {
    buildLogWrapper('fatal', mergingObject, message);
  },
  silent: (mergingObject, message) => {
    buildLogWrapper('silent', mergingObject, message);
  },
});

/**
 * Creates a child logger for a section.
 * Debug may be enabled for a section using LOG_DEBUG.
 * @param {string} section
 * @param {pino.Bindings} bindings
 * @param {pino.ChildLoggerOptions} options
 */
export function child(section, bindings, options) {
  /** @type{Partial<pino.ChildLoggerOptions>} */
  const optionsOverride = {};

  // Check if the section matches any debug section pattern
  for (const debugSection of logging.debugSections) {
    const regex = new RegExp(`^${debugSection.replace(/\*/g, '.*')}$`);
    if (regex.test(section)) {
      optionsOverride.level = 'debug';
      break;
    }
  }

  const extraOptions = { ...options, ...optionsOverride };
  return tracing.prevent({
    trace: (mergingObject, message) => {
      buildLogWrapper('trace', mergingObject, message, bindings, extraOptions);
    },
    debug: (mergingObject, message) => {
      buildLogWrapper('debug', mergingObject, message, bindings, extraOptions);
    },
    info: (mergingObject, message) => {
      buildLogWrapper('info', mergingObject, message, bindings, extraOptions);
    },
    warn: (mergingObject, message) => {
      buildLogWrapper('warn', mergingObject, message, bindings, extraOptions);
    },
    error: (mergingObject, message) => {
      buildLogWrapper('error', mergingObject, message, bindings, extraOptions);
    },
    fatal: (mergingObject, message) => {
      buildLogWrapper('fatal', mergingObject, message, bindings, extraOptions);
    },
    silent: (mergingObject, message) => {
      buildLogWrapper('silent', mergingObject, message, bindings, extraOptions);
    },
  });
}

export const SCOPES = {
  LEARNING_CONTENT: 'learningcontent',
  IAM: 'iam',
  LLM: 'llm',
  LTI: 'lti',
  DEVCOMP: 'devcomp',
  CERTIFICATION: 'certification',
};

function messageFormatCompact(log, messageKey, _logLevel, { colors }) {
  const message = log[messageKey];
  const { err, req, res, responseTime } = log;

  // compact log for errors
  if (err) {
    const stack = colors.red(err.stack);
    return `${message}\n${stack}`;
  }

  // compact log for HTTP requests
  if (req && res) {
    const method = req.method?.toUpperCase();

    const queries = req.metrics?.knexQueryCount ? `sql:${req.metrics.knexQueryCount}` : '';
    const queriesTime = req.metrics?.knexTotalTimeSpent ? `sql-time:${req.metrics.knexTotalTimeSpent}` : '';

    const statusCode = res.statusCode >= 400 ? colors.red(res.statusCode) : colors.greenBright(res.statusCode);
    const request = colors.magentaBright([method, req.url].filter(Boolean).join(' '));
    const details = colors.yellow([queries, queriesTime].filter(Boolean).join(' '));
    const time = colors.gray(`(${responseTime}ms)`);

    const correlationInfoCompacted = omitNilAndKeys({
      user_id: req.user_id,
      request_id: req.request_id,
      scriptId: req.scriptId,
      jobId: req.jobId,
      [CORRELATION_METADATA]: req[CORRELATION_METADATA],
    });
    const correlationInfo = colors.gray(JSON.stringify(correlationInfoCompacted));

    return [statusCode, request, details, time, correlationInfo].filter(Boolean).join(' - ');
  }

  // compact log by default and remove null/undefined values
  const EXCLUDED_KEYS = new Set([
    messageKey,
    'id',
    'level',
    'time',
    'pid',
    'hostname',
    'uri',
    'address',
    'event',
    'started',
    'created',
  ]);
  const compactLog = omitNilAndKeys(log, EXCLUDED_KEYS);

  const details = Object.keys(compactLog).length > 0 ? colors.gray(JSON.stringify(compactLog)) : '';
  return `${message} ${details}`;
}

const omitNilAndKeys = (obj, keys = []) => {
  const excluded = new Set(keys);
  return Object.fromEntries(Object.entries(obj).filter(([key, value]) => !excluded.has(key) && value != null));
};
