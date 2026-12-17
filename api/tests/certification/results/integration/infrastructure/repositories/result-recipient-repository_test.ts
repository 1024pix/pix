import { expect } from 'chai';

import { type ResultRecipient } from '../../../../../../src/certification/results/domain/read-models/ResultRecipient.ts';
import * as resultRecipientRepository from '../../../../../../src/certification/results/infrastructure/repositories/result-recipient-repository.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  results: {
    buildResultRecipient: (data: { email: string }) => ResultRecipient;
  };
};
const databaseFactory = databaseBuilder.factory as typeof databaseBuilder.factory & {
  buildUser: (data: { email: string }) => { id: number };
  buildCertificationCenterMembership: (data: {
    userId: number;
    certificationCenterId: number;
    isReferer: boolean;
    disabledAt: Date | null;
  }) => { id: number };
};

describe('Certification | Results | Integration | Infrastructure | Repository | Result Recipient', function () {
  describe('#findBySession', function () {
    it('returns the distinct result recipients of the certification results of the session', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      buildCertificationResultForCandidate({ sessionId, resultRecipientEmail: 'prescripteur@example.net' });
      buildCertificationResultForCandidate({ sessionId, resultRecipientEmail: 'Prescripteur@Example.net' });
      buildCertificationResultForCandidate({ sessionId, resultRecipientEmail: 'autre.prescripteur@example.net' });
      buildCertificationResultForCandidate({ sessionId, resultRecipientEmail: null });
      buildCertificationResultForCandidate({
        sessionId: otherSessionId,
        resultRecipientEmail: 'prescripteur.autre.session@example.net',
      });
      databaseBuilder.factory.buildCertificationCandidate({
        sessionId,
        resultRecipientEmail: 'candidat.absent@example.net',
      });
      await databaseBuilder.commit();

      // when
      const resultRecipients = await resultRecipientRepository.findBySession({ sessionId });

      // then
      expect(resultRecipients).to.deep.equal([
        certificationDomainBuilder.results.buildResultRecipient({ email: 'autre.prescripteur@example.net' }),
        certificationDomainBuilder.results.buildResultRecipient({ email: 'prescripteur@example.net' }),
      ]);
    });

    it('returns an empty array when the session has no result recipient', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      buildCertificationResultForCandidate({ sessionId, resultRecipientEmail: null });
      await databaseBuilder.commit();

      // when
      const resultRecipients = await resultRecipientRepository.findBySession({ sessionId });

      // then
      expect(resultRecipients).to.deep.equal([]);
    });
  });

  describe('#findCleaReferersBySession', function () {
    it('returns the active referers of the certification center of the session', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const otherCertificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      buildMember({ certificationCenterId, email: 'referent@example.net', isReferer: true });
      buildMember({ certificationCenterId, email: 'membre@example.net', isReferer: false });
      buildMember({
        certificationCenterId,
        email: 'referent.desactive@example.net',
        isReferer: true,
        disabledAt: new Date('2026-01-01'),
      });
      buildMember({
        certificationCenterId: otherCertificationCenterId,
        email: 'referent.autre.centre@example.net',
        isReferer: true,
      });
      await databaseBuilder.commit();

      // when
      const referers = await resultRecipientRepository.findCleaReferersBySession({ sessionId });

      // then
      expect(referers).to.deep.equal([
        certificationDomainBuilder.results.buildResultRecipient({ email: 'referent@example.net' }),
      ]);
    });

    it('returns an empty array when the certification center of the session has no active referer', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const sessionId = databaseBuilder.factory.buildSession({ certificationCenterId }).id;
      buildMember({ certificationCenterId, email: 'membre@example.net', isReferer: false });
      await databaseBuilder.commit();

      // when
      const referers = await resultRecipientRepository.findCleaReferersBySession({ sessionId });

      // then
      expect(referers).to.deep.equal([]);
    });
  });
});

function buildCertificationResultForCandidate({
  sessionId,
  resultRecipientEmail,
}: {
  sessionId: number;
  resultRecipientEmail: string | null;
}) {
  const candidate = databaseBuilder.factory.buildCertificationCandidate({ sessionId, resultRecipientEmail });
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
    sessionId,
    candidateId: candidate.id,
    userId: candidate.userId,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: databaseBuilder.factory.buildCertificationResult().id,
    userId: candidate.userId,
    sessionId,
    certificationCourseId,
  });
}

function buildMember({
  certificationCenterId,
  email,
  isReferer,
  disabledAt = null,
}: {
  certificationCenterId: number;
  email: string;
  isReferer: boolean;
  disabledAt?: Date | null;
}) {
  const userId = databaseFactory.buildUser({ email }).id;
  databaseFactory.buildCertificationCenterMembership({ userId, certificationCenterId, isReferer, disabledAt });
}
