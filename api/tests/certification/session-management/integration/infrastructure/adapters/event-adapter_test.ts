import { expect } from 'chai';
import sinon from 'sinon';

import * as eventAdapter from '../../../../../../src/certification/session-management/infrastructure/adapters/event-adapter.ts';
import { EVENT_NAMES } from '../../../../../../src/certification/shared/domain/constants/event-names.ts';
import { knex } from '../../../../../tooling/databases.js';

describe('Certification | Session Management | Integration | Infrastructure | Adapters | event-adapter', function () {
  const now = new Date('2023-02-02');

  beforeEach(function () {
    sinon.useFakeTimers({ now, toFake: ['Date'] });
  });

  describe('#onCandidateAuthorizedToStart', function () {
    it('should log the event', async function () {
      // when
      await eventAdapter.onCandidateAuthorizedToStart({
        candidateId: 123,
        authorizedToStartAt: new Date('2021-01-01'),
      });

      // then
      expect(await findEvents()).to.deep.equal([
        {
          eventName: EVENT_NAMES.CANDIDATE_AUTHORIZED_TO_START,
          candidateId: 123,
          createdAt: now,
          metadata: { id: 123, authorizedToStartAt: '2021-01-01T00:00:00.000Z' },
        },
      ]);
    });
  });

  describe('#onCandidateAuthorizedToResume', function () {
    it('should log the event', async function () {
      // when
      await eventAdapter.onCandidateAuthorizedToResume({
        candidateId: 123,
        authorizedToStartAt: new Date('2021-01-01'),
      });

      // then
      expect(await findEvents()).to.deep.equal([
        {
          eventName: EVENT_NAMES.CANDIDATE_AUTHORIZED_TO_RESUME,
          candidateId: 123,
          createdAt: now,
          metadata: { id: 123, authorizedToStartAt: '2021-01-01T00:00:00.000Z' },
        },
      ]);
    });
  });

  describe('#onCandidateUnauthorizedToStart', function () {
    it('should log the event', async function () {
      // when
      await eventAdapter.onCandidateUnauthorizedToStart({ candidateId: 123 });

      // then
      expect(await findEvents()).to.deep.equal([
        {
          eventName: EVENT_NAMES.CANDIDATE_UNAUTHORIZED_TO_START,
          candidateId: 123,
          createdAt: now,
          metadata: { id: 123, authorizedToStartAt: null },
        },
      ]);
    });
  });
});

async function findEvents(): Promise<object[]> {
  return knex('certification_events').select('eventName', 'candidateId', 'createdAt', 'metadata').orderBy('id');
}
