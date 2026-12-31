import { expect } from 'chai';
import sinon from 'sinon';

import { EVENT_NAMES } from '../../../../../../src/certification/shared/domain/constants/event-names.ts';
import * as eventRepository from '../../../../../../src/certification/shared/infrastructure/repositories/event-repository.ts';
import { knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Shared | Integration | Repository | Event', function () {
  describe('#push', function () {
    it('persists the events in db', async function () {
      // given
      const event1 = domainBuilder.certification.shared.buildCertificationEvent({
        name: EVENT_NAMES.CANDIDATE_ENROLLED_ODS,
        candidateId: 123,
        createdAt: new Date('2021-01-01T00:00:00Z'),
        metadata: { foo: 'bar' },
      });
      const event2 = domainBuilder.certification.shared.buildCertificationEvent({
        name: EVENT_NAMES.CANDIDATE_RECONCILED,
        candidateId: 456,
        createdAt: new Date('2022-02-02T02:02:02Z'),
        metadata: { foo: 'bar2' },
      });

      // when
      await eventRepository.push([event1, event2]);

      // then
      const events = await knex('certification_events').select().orderBy('id');
      sinon.assert.match(events, [
        {
          id: sinon.match.number,
          eventName: EVENT_NAMES.CANDIDATE_ENROLLED_ODS,
          candidateId: 123,
          createdAt: new Date('2021-01-01T00:00:00Z'),
          metadata: { foo: 'bar' },
        },
        {
          id: sinon.match.number,
          eventName: EVENT_NAMES.CANDIDATE_RECONCILED,
          candidateId: 456,
          createdAt: new Date('2022-02-02T02:02:02Z'),
          metadata: { foo: 'bar2' },
        },
      ]);
    });

    it('persists a SQL null when there is no metadata', async function () {
      // given
      const event = domainBuilder.certification.shared.buildCertificationEvent({ candidateId: 123, metadata: null });

      // when
      await eventRepository.push([event]);

      // then
      const candidateIds = await knex('certification_events').whereNull('metadata').pluck('candidateId');
      expect(candidateIds).to.deep.equal([123]);
    });
  });
});
