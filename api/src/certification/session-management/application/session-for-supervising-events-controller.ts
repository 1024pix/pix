import { PassThrough } from 'node:stream';

import type { Request, ResponseObject, ResponseToolkit } from '@hapi/hapi';

import { tokenService } from '../../../shared/domain/services/token-service.js';
import * as supervisingEventsRepository from '../../shared/infrastructure/repositories/supervising-events-repository.ts';

// Proxies close connections that stay silent for too long
const PING_INTERVAL_MS = 25_000;

const openStreams = new Set<PassThrough>();

function subscribe(
  request: Request,
  h: ResponseToolkit,
  dependencies = { supervisingEventsRepository, tokenService },
): ResponseObject {
  const sessionId = Number(request.params.sessionId);
  const stream = new PassThrough();
  openStreams.add(stream);

  const unsubscribe = dependencies.supervisingEventsRepository.subscribeToSession({
    sessionId,
    onSessionUpdated: () => stream.write(_formatEvent('session-updated')),
  });
  const pingInterval = setInterval(() => stream.write(': ping\n\n'), PING_INTERVAL_MS);
  // The access token is only checked when the stream opens: the stream must not outlive it
  const expirationTimeout = setTimeout(
    () => stream.end(),
    _getAccessTokenRemainingTimeMs(request, dependencies.tokenService),
  );

  stream.once('close', () => {
    unsubscribe();
    clearInterval(pingInterval);
    clearTimeout(expirationTimeout);
    openStreams.delete(stream);
  });
  request.events.once('disconnect', () => stream.destroy());

  stream.write(_formatEvent('ready'));

  return h.response(stream).type('text/event-stream').header('cache-control', 'no-store');
}

function closeAll(): void {
  for (const stream of openStreams) {
    stream.end();
  }
}

function _formatEvent(name: string): string {
  // Browsers and parsers ignore events without data
  return `event: ${name}\ndata: {}\n\n`;
}

function _getAccessTokenRemainingTimeMs(
  request: Request,
  { extractTokenFromAuthorizationHeader, getDecodedToken }: typeof tokenService,
): number {
  const accessToken = extractTokenFromAuthorizationHeader(request.headers.authorization) as string;
  const { exp } = getDecodedToken(accessToken) as { exp: number };
  return Math.max(exp * 1000 - Date.now(), 0);
}

export const sessionForSupervisingEventsController = { subscribe, closeAll };
