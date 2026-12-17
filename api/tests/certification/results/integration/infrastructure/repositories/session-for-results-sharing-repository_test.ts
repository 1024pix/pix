import { expect } from 'chai';
import type { Knex } from 'knex';

import { type SessionForResultsSharing } from '../../../../../../src/certification/results/domain/read-models/SessionForResultsSharing.ts';
import * as sessionForResultsSharingRepository from '../../../../../../src/certification/results/infrastructure/repositories/session-for-results-sharing-repository.ts';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const knexConn = knex as Knex;
// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  results: {
    buildSessionForResultsSharing: (data: Partial<SessionForResultsSharing>) => SessionForResultsSharing;
  };
};

describe('Certification | Results | Integration | Infrastructure | Repository | sessionForResultsSharing', function () {
  describe('#get', function () {
    it('should return a sessionForResultsSharing with the session data', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter({ name: 'Centre de test' }).id;
      const sessionId = databaseBuilder.factory.buildSession({
        date: '2024-06-15',
        time: '14:30:00',
        certificationCenter: 'Centre de test',
        certificationCenterId,
      }).id;
      await databaseBuilder.commit();

      // when
      const result = await sessionForResultsSharingRepository.get(sessionId);

      // then
      expect(result).to.deep.equal(
        certificationDomainBuilder.results.buildSessionForResultsSharing({
          id: sessionId,
          date: '2024-06-15',
          time: '14:30:00',
          certificationCenter: 'Centre de test',
        }),
      );
    });

    it('should return null when session does not exist', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      await databaseBuilder.commit();

      // when
      const result = await sessionForResultsSharingRepository.get(sessionId + 1);

      // then
      expect(result).to.equal(null);
    });
  });

  describe('#findPublishedSessionIds', function () {
    it('should return the ids of the given sessions that are published', async function () {
      // given
      const publishedSessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date() }).id;
      const unpublishedSessionId = databaseBuilder.factory.buildSession({ publishedAt: null }).id;
      databaseBuilder.factory.buildSession({ publishedAt: new Date() });
      await databaseBuilder.commit();

      // when
      const sessionIds = await sessionForResultsSharingRepository.findPublishedSessionIds({
        sessionIds: [publishedSessionId, unpublishedSessionId],
      });

      // then
      expect(sessionIds).to.deep.equal([publishedSessionId]);
    });
  });

  describe('#flagResultsAsSentToPrescriber', function () {
    it('sets the date the results were sent to the prescribers on the given session only', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession({ resultsSentToPrescriberAt: null }).id;
      const otherSessionId = databaseBuilder.factory.buildSession({ resultsSentToPrescriberAt: null }).id;
      await databaseBuilder.commit();

      // when
      await sessionForResultsSharingRepository.flagResultsAsSentToPrescriber({
        sessionId,
        resultsSentToPrescriberAt: new Date('2026-01-01T10:00:00Z'),
      });

      // then
      const sessions = await knexConn('sessions')
        .select('id', 'resultsSentToPrescriberAt')
        .whereIn('id', [sessionId, otherSessionId])
        .orderBy('id');
      expect(sessions).to.deep.equal([
        { id: sessionId, resultsSentToPrescriberAt: new Date('2026-01-01T10:00:00Z') },
        { id: otherSessionId, resultsSentToPrescriberAt: null },
      ]);
    });
  });
});
