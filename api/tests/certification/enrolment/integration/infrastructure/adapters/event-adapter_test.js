import { expect } from 'chai';

import * as eventAdapter from '../../../../../../src/certification/enrolment/infrastructure/adapters/event-adapter.ts';
import { EVENT_NAMES } from '../../../../../../src/certification/shared/domain/constants/event-names.ts';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Enrolment | Integration | Infrastructure | Adapters | event-adapter', function () {
  let coreCandidate, cleaCandidate;

  beforeEach(function () {
    coreCandidate = domainBuilder.certification.enrolment
      .candidateBuilder()
      .withSubscription(Frameworks.CORE)
      .withParameters({ id: 123, createdAt: new Date('2021-01-01') })
      .build();
    cleaCandidate = domainBuilder.certification.enrolment
      .candidateBuilder()
      .withSubscription(Frameworks.CLEA)
      .withParameters({ id: 456, createdAt: new Date('2022-01-01') })
      .build();
  });

  describe('#onCandidateEnrolledIndividually', function () {
    it('should log the event with the subscription', async function () {
      // when
      await eventAdapter.onCandidateEnrolledIndividually({ candidate: coreCandidate });

      // then
      expect(await findEvents()).to.deep.equal([
        {
          eventName: EVENT_NAMES.CANDIDATE_ENROLLED_INDIVIDUAL,
          candidateId: 123,
          createdAt: new Date('2021-01-01'),
          metadata: { subscription: Frameworks.CORE },
        },
      ]);
    });
  });

  [
    { functionName: 'onCandidatesEnrolledWithImportSheet', eventName: EVENT_NAMES.CANDIDATE_ENROLLED_ODS },
    { functionName: 'onCandidatesEnrolledWithMassSessionsImport', eventName: EVENT_NAMES.CANDIDATE_ENROLLED_CSV },
    { functionName: 'onCandidatesEnrolledSco', eventName: EVENT_NAMES.CANDIDATE_ENROLLED_SCO },
  ].forEach(({ functionName, eventName }) => {
    describe(`#${functionName}`, function () {
      it(`should log one ${eventName} event per candidate, with the subscription`, async function () {
        // when
        await eventAdapter[functionName]({ candidates: [coreCandidate, cleaCandidate] });

        // then
        expect(await findEvents()).to.deep.equal([
          {
            eventName,
            candidateId: 123,
            createdAt: new Date('2021-01-01'),
            metadata: { subscription: Frameworks.CORE },
          },
          {
            eventName,
            candidateId: 456,
            createdAt: new Date('2022-01-01'),
            metadata: { subscription: Frameworks.CLEA },
          },
        ]);
      });
    });
  });

  describe('#onCandidateReconciled', function () {
    it('should log the event at the reconciliation date', async function () {
      // given
      const reconciledCandidate = domainBuilder.certification.enrolment
        .candidateBuilder()
        .asReconciled({ userId: 1, reconciledAt: new Date('2021-02-01') })
        .withParameters({ id: 123, createdAt: new Date('2021-01-01') })
        .build();

      // when
      await eventAdapter.onCandidateReconciled({ candidate: reconciledCandidate });

      // then
      expect(await findEvents()).to.deep.equal([
        {
          eventName: EVENT_NAMES.CANDIDATE_RECONCILED,
          candidateId: 123,
          createdAt: new Date('2021-02-01'),
          metadata: null,
        },
      ]);
    });
  });
});

function findEvents() {
  return knex('certification_events').select('eventName', 'candidateId', 'createdAt', 'metadata').orderBy('id');
}
