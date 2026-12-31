import { expect } from 'chai';
import sinon from 'sinon';

import { pushEvents } from '../../../../../../src/certification/shared/application/api/event-api.ts';
import { EVENT_NAMES } from '../../../../../../src/certification/shared/domain/constants/event-names.ts';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';
import { useFeatureToggle } from '../../../../../tooling/test-utils/use-feature-toggle.js';

describe('Certification | Shared | Integration | Application | API | Event', function () {
  let warnSpy;

  beforeEach(function () {
    warnSpy = sinon.spy(logger, 'warn');
  });

  describe('#pushEvents', function () {
    context('when FT isEventSourcingCertificationEnabled is enabled', function () {
      beforeEach(async function () {
        await useFeatureToggle('isEventSourcingCertificationEnabled', true);
      });

      it('persists several events', async function () {
        // given
        const event1 = {
          candidateId: 123,
          name: EVENT_NAMES.CANDIDATE_ENROLLED_ODS,
          createdAt: new Date('2021-01-01T00:00:00Z'),
          metadata: { foo: 'bar' },
        };
        const event2 = {
          candidateId: 156,
          name: EVENT_NAMES.CANDIDATE_RECONCILED,
          createdAt: new Date('2023-02-02T00:00:00Z'),
          metadata: { foo2: 'bar2' },
        };

        // when
        await pushEvents({ events: [event1, event2] });

        // then
        const events = await knex('certification_events').select().orderBy('id');
        sinon.assert.match(events, [
          {
            id: sinon.match.number,
            candidateId: 123,
            eventName: EVENT_NAMES.CANDIDATE_ENROLLED_ODS,
            createdAt: new Date('2021-01-01T00:00:00Z'),
            metadata: { foo: 'bar' },
          },
          {
            id: sinon.match.number,
            candidateId: 156,
            eventName: EVENT_NAMES.CANDIDATE_RECONCILED,
            createdAt: new Date('2023-02-02T00:00:00Z'),
            metadata: { foo2: 'bar2' },
          },
        ]);
      });

      it('does nothing when no events given', async function () {
        // when
        await pushEvents({ events: [] });

        // then
        const events = await knex('certification_events').select();
        expect(events).to.deep.equal([]);
        sinon.assert.notCalled(warnSpy);
      });

      it('logs a warn when something goes wrong, without throwing', async function () {
        // given
        const event1 = {
          candidateId: 123,
          name: EVENT_NAMES.CANDIDATE_ENROLLED_ODS,
          createdAt: new Date('2021-01-01T00:00:00Z'),
          metadata: { foo: 'bar' },
        };
        const event2 = {
          candidateId: 'ILLEGAL_VALUE',
          name: EVENT_NAMES.CANDIDATE_RECONCILED,
          createdAt: new Date('2023-02-02T00:00:00Z'),
          metadata: { foo2: 'bar2' },
        };

        // when
        await pushEvents({ events: [event1, event2] });

        // then
        const events = await knex('certification_events').select();
        expect(events).to.deep.equal([]);
        sinon.assert.calledWith(
          warnSpy,
          {
            event: 'certification-events-push',
            error: sinon.match.instanceOf(Error),
          },
          'Error while pushing certification events CANDIDATE_ENROLLED_ODS:123, CANDIDATE_RECONCILED:ILLEGAL_VALUE',
        );
      });
    });

    context('when called within a transaction', function () {
      beforeEach(async function () {
        await useFeatureToggle('isEventSourcingCertificationEnabled', true);
      });

      it('persists the events once the transaction is committed', async function () {
        // given
        const event = {
          candidateId: 123,
          name: EVENT_NAMES.CANDIDATE_ENROLLED_CSV,
          createdAt: new Date('2021-01-01T00:00:00Z'),
          metadata: null,
        };
        let eventsDuringTransaction;

        // when
        await DomainTransaction.execute(async () => {
          await pushEvents({ events: [event] });
          eventsDuringTransaction = await DomainTransaction.getConnection()('certification_events').select();
        });

        // then
        expect(eventsDuringTransaction).to.deep.equal([]);
        const candidateIds = await knex('certification_events').pluck('candidateId');
        expect(candidateIds).to.deep.equal([123]);
      });

      it('persists nothing when the transaction is rolled back', async function () {
        // given
        const event = {
          candidateId: 123,
          name: EVENT_NAMES.CANDIDATE_ENROLLED_CSV,
          createdAt: new Date('2021-01-01T00:00:00Z'),
          metadata: null,
        };

        // when
        const error = await catchErr(DomainTransaction.execute)(async () => {
          await pushEvents({ events: [event] });
          throw new Error('rollback');
        });

        // then
        expect(error.message).to.equal('rollback');
        const events = await knex('certification_events').select();
        expect(events).to.deep.equal([]);
      });

      it('does not prevent the transaction from being committed when the events cannot be persisted', async function () {
        // given
        const sessionId = databaseBuilder.factory.buildSession({ address: 'before' }).id;
        await databaseBuilder.commit();
        const event = {
          candidateId: 'ILLEGAL_VALUE',
          name: EVENT_NAMES.CANDIDATE_ENROLLED_CSV,
          createdAt: new Date('2021-01-01T00:00:00Z'),
          metadata: null,
        };

        // when
        await DomainTransaction.execute(async () => {
          await pushEvents({ events: [event] });
          await DomainTransaction.getConnection()('sessions').where({ id: sessionId }).update({ address: 'after' });
        });

        // then
        const { address } = await knex('sessions').where({ id: sessionId }).first();
        expect(address).to.equal('after');
        sinon.assert.calledOnce(warnSpy);
      });
    });

    context('when FT isEventSourcingCertificationEnabled is disabled', function () {
      it('does nothing', async function () {
        // given
        await useFeatureToggle('isEventSourcingCertificationEnabled', false);
        const event = {
          candidateId: 123,
          name: EVENT_NAMES.CANDIDATE_ENROLLED_ODS,
          createdAt: new Date('2021-01-01T00:00:00Z'),
          metadata: { foo: 'bar' },
        };

        // when
        await pushEvents({ events: [event] });

        // then
        const events = await knex('certification_events').select();
        expect(events).to.deep.equal([]);
      });
    });
  });
});
