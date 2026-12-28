import { expect } from 'chai';

import { type Result, RESULT_STATUSES } from '../../../../../../src/certification/cpf/domain/models/Result.ts';
import * as resultRepository from '../../../../../../src/certification/cpf/infrastructure/repositories/result-repository.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  cpf: { buildResult: (props?: Partial<ConstructorParameters<typeof Result>[0]>) => Result };
};
const cpfBuilders = certificationDomainBuilder.cpf;

describe('Certification | CPF | Integration | Infrastructure | Repositories | Result', function () {
  describe('#findPublishedBySessionId', function () {
    it('returns the published results of the given session only, ordered by id', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      const validatedResult = buildResultInSession(sessionId, {
        id: '00000000-0000-4000-8000-000000000002',
        algorithmEngineVersion: AlgorithmEngineVersion.V2,
        status: RESULT_STATUSES.VALIDATED,
        framework: Frameworks.DROIT,
        firstName: 'Buffy',
        middleName: 'Anne',
        thirdName: null,
        lastName: 'Summers',
        birthdate: '1981-01-19',
        birthPostalCode: null,
        birthINSEECode: '75115',
        startedAt: new Date('2026-11-01T09:00:00Z'),
        deliveredAt: new Date('2026-11-15T09:00:00Z'),
        pixScore: 450,
        accessModality: 'FORMATION_INITIALE_HORS_APPRENTISSAGE',
      });
      const rejectedResult = buildResultInSession(sessionId, {
        id: '00000000-0000-4000-8000-000000000001',
        status: RESULT_STATUSES.REJECTED,
        firstName: 'Willow',
        middleName: null,
        thirdName: null,
        lastName: 'Rosenberg',
        birthdate: '1981-06-01',
        birthPostalCode: '66000',
        birthINSEECode: null,
        startedAt: new Date('2026-11-01T09:00:00Z'),
        deliveredAt: new Date('2026-11-15T09:00:00Z'),
        pixScore: 0,
        accessModality: 'CANDIDAT_LIBRE',
      });
      buildResultInSession(sessionId, {
        status: 'pending',
        deliveredAt: null,
        franceCompetencesMinScore: null,
        maxReachableLevel: null,
        reachedMeshIndex: null,
        pixScore: null,
        competenceMarks: null,
      });
      buildResultInSession(otherSessionId, { status: RESULT_STATUSES.VALIDATED });
      await databaseBuilder.commit();

      // when
      const results = await resultRepository.findPublishedBySessionId(sessionId);

      // then
      expect(results).to.deep.equal([
        cpfBuilders.buildResult({
          idTechnique: rejectedResult,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          status: RESULT_STATUSES.REJECTED,
          framework: Frameworks.CORE,
          startedAt: new Date('2026-11-01T09:00:00Z'),
          deliveredAt: new Date('2026-11-15T09:00:00Z'),
          pixScore: 0,
          modaliteAcces: 'CANDIDAT_LIBRE',
          nomNaissance: 'Rosenberg',
          prenom1: 'Willow',
          prenom2: null,
          prenom3: null,
          birthdate: '1981-06-01',
          birthINSEECode: null,
          birthPostalCode: '66000',
        }),
        cpfBuilders.buildResult({
          idTechnique: validatedResult,
          algorithmEngineVersion: AlgorithmEngineVersion.V2,
          status: RESULT_STATUSES.VALIDATED,
          framework: Frameworks.DROIT,
          startedAt: new Date('2026-11-01T09:00:00Z'),
          deliveredAt: new Date('2026-11-15T09:00:00Z'),
          pixScore: 450,
          modaliteAcces: 'FORMATION_INITIALE_HORS_APPRENTISSAGE',
          nomNaissance: 'Summers',
          prenom1: 'Buffy',
          prenom2: 'Anne',
          prenom3: null,
          birthdate: '1981-01-19',
          birthINSEECode: '75115',
          birthPostalCode: null,
        }),
      ]);
    });

    it('returns an empty array when the session has no published result', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      buildResultInSession(otherSessionId, { status: RESULT_STATUSES.VALIDATED });
      await databaseBuilder.commit();

      // when
      const results = await resultRepository.findPublishedBySessionId(sessionId);

      // then
      expect(results).to.deep.equal([]);
    });
  });
});

function buildResultInSession(sessionId: number, certificationResultAttributes: Record<string, unknown>) {
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId });
  const certificationResultId = databaseBuilder.factory.buildCertificationResult(certificationResultAttributes).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId: certificationCourse.userId,
    sessionId,
    certificationCourseId: certificationCourse.id,
  });
  return certificationResultId;
}
