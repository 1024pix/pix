import { expect } from 'chai';

import * as eventAdapter from '../../../../../../src/certification/enrolment/infrastructure/adapters/event-adapter.ts';
import { EVENT_NAMES } from '../../../../../../src/certification/shared/domain/constants/event-names.ts';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | Enrolment | Integration | Infrastructure | Adapters | event-adapter', function () {
  let candidateA, candidateB, enrolmentMetadataA, enrolmentMetadataB;

  beforeEach(function () {
    candidateA = domainBuilder.certification.enrolment
      .candidateBuilder()
      .asReconciled({ userId: 1, reconciledAt: new Date('2021-02-01') })
      .asScoCandidate({ organizationLearnerId: 2 })
      .withSubscription(Frameworks.CORE)
      .withIdentity({ firstName: 'firstName A', lastName: 'lastName A', birthdate: '2000-01-01' })
      .withParameters({
        id: 123,
        birthCity: 'birthCity A',
        birthProvinceCode: 'birthProvinceCode A',
        birthCountry: 'birthCountry A',
        birthPostalCode: 'birthPostalCode A',
        birthINSEECode: 'birthINSEECode A',
        sex: 'F',
        resultRecipientEmail: 'resultRecipientEmail A',
        externalId: 'externalId A',
        extraTimePercentage: 1,
        createdAt: new Date('2021-01-01'),
        sessionId: 3,
        billingMode: 'billingMode A',
        prepaymentCode: 'prepaymentCode A',
        accessibilityAdjustmentNeeded: false,
      })
      .build();
    enrolmentMetadataA = {
      id: 123,
      firstName: 'firstName A',
      lastName: 'lastName A',
      birthCity: 'birthCity A',
      birthProvinceCode: 'birthProvinceCode A',
      birthCountry: 'birthCountry A',
      birthPostalCode: 'birthPostalCode A',
      birthINSEECode: 'birthINSEECode A',
      sex: 'F',
      resultRecipientEmail: 'resultRecipientEmail A',
      externalId: 'externalId A',
      birthdate: '2000-01-01',
      extraTimePercentage: 1,
      createdAt: '2021-01-01T00:00:00.000Z',
      sessionId: 3,
      userId: 1,
      organizationLearnerId: 2,
      billingMode: 'billingMode A',
      prepaymentCode: 'prepaymentCode A',
      subscription: Frameworks.CORE,
      accessibilityAdjustmentNeeded: false,
      reconciledAt: '2021-02-01T00:00:00.000Z',
    };
    candidateB = domainBuilder.certification.enrolment
      .candidateBuilder()
      .withSubscription(Frameworks.CLEA)
      .withIdentity({ firstName: 'firstName B', lastName: 'lastName B', birthdate: '2000-02-02' })
      .withParameters({ id: 456, createdAt: new Date('2022-01-01'), sessionId: 3 })
      .build();
    enrolmentMetadataB = {
      id: 456,
      firstName: 'firstName B',
      lastName: 'lastName B',
      birthCity: null,
      birthProvinceCode: null,
      birthCountry: null,
      birthPostalCode: null,
      birthINSEECode: null,
      sex: 'F',
      resultRecipientEmail: null,
      externalId: null,
      birthdate: '2000-02-02',
      extraTimePercentage: null,
      createdAt: '2022-01-01T00:00:00.000Z',
      sessionId: 3,
      userId: null,
      organizationLearnerId: null,
      billingMode: null,
      prepaymentCode: null,
      subscription: Frameworks.CLEA,
      accessibilityAdjustmentNeeded: false,
      reconciledAt: null,
    };
  });

  describe('#onCandidateEnrolledIndividually', function () {
    it('should log the event', async function () {
      // when
      await eventAdapter.onCandidateEnrolledIndividually({ candidate: candidateA });

      // then
      expect(await findEvents()).to.deep.equal([
        {
          eventName: EVENT_NAMES.CANDIDATE_ENROLLED_INDIVIDUAL,
          candidateId: 123,
          createdAt: new Date('2021-01-01'),
          metadata: enrolmentMetadataA,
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
      it(`should log one ${eventName} event per candidate`, async function () {
        // when
        await eventAdapter[functionName]({ candidates: [candidateA, candidateB] });

        // then
        expect(await findEvents()).to.deep.equal([
          { eventName, candidateId: 123, createdAt: new Date('2021-01-01'), metadata: enrolmentMetadataA },
          { eventName, candidateId: 456, createdAt: new Date('2022-01-01'), metadata: enrolmentMetadataB },
        ]);
      });
    });
  });

  describe('#onCandidateReconciled', function () {
    it('should log the event at the reconciliation date', async function () {
      // when
      await eventAdapter.onCandidateReconciled({ candidate: candidateA });

      // then
      expect(await findEvents()).to.deep.equal([
        {
          eventName: EVENT_NAMES.CANDIDATE_RECONCILED,
          candidateId: 123,
          createdAt: new Date('2021-02-01'),
          metadata: { reconciledAt: '2021-02-01T00:00:00.000Z', userId: 1 },
        },
      ]);
    });
  });
});

function findEvents() {
  return knex('certification_events').select('eventName', 'candidateId', 'createdAt', 'metadata').orderBy('id');
}
