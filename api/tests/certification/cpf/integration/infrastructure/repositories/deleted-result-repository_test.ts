import { expect } from 'chai';

import { DeletedResult } from '../../../../../../src/certification/cpf/domain/models/DeletedResult.ts';
import * as deletedResultRepository from '../../../../../../src/certification/cpf/infrastructure/repositories/deleted-result-repository.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';

// The builder is not typed: TS infers that deletedAt can only be null
const buildOrganizationLearner = databaseBuilder.factory.buildOrganizationLearner as unknown as (data: {
  middleName: string;
  thirdName: string;
  deletedAt: Date;
}) => { id: number };

const CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_CERTIFICATION_RESULT_ID = '00000000-0000-4000-8000-000000000002';

const COURSE = {
  createdAt: new Date('2026-11-01T09:00:00Z'),
  lastName: 'Summers',
  firstName: 'Buffy',
  birthdate: '1981-01-19',
  birthINSEECode: '75115',
  birthPostalCode: null,
};
const HOLDER = {
  startedAt: COURSE.createdAt,
  nomNaissance: 'Summers',
  prenom1: 'Buffy',
  birthdate: '1981-01-19',
  birthINSEECode: '75115',
  birthPostalCode: null,
};

describe('Certification | CPF | Integration | Infrastructure | Repositories | DeletedResult', function () {
  describe('#find', function () {
    it('rebuilds the deleted results from their certification courses', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        middleName: 'Anne',
        thirdName: 'Elizabeth',
      }).id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({ sessionId, organizationLearnerId }).id;
      const scoCourseId = databaseBuilder.factory.buildCertificationCourse({ ...COURSE, sessionId, candidateId }).id;
      const courseId = databaseBuilder.factory.buildCertificationCourse({ ...COURSE, sessionId }).id;
      databaseBuilder.factory.buildCertificationCourse({ ...COURSE, sessionId });
      await databaseBuilder.commit();

      // when
      const deletedResults = await deletedResultRepository.find([
        { certificationResultId: CERTIFICATION_RESULT_ID, certificationCourseId: scoCourseId },
        { certificationResultId: OTHER_CERTIFICATION_RESULT_ID, certificationCourseId: courseId },
      ]);

      // then
      expect(deletedResults).to.have.deep.members([
        new DeletedResult({
          ...HOLDER,
          idTechnique: CERTIFICATION_RESULT_ID,
          prenom2: 'Anne',
          prenom3: 'Elizabeth',
        }),
        new DeletedResult({ ...HOLDER, idTechnique: OTHER_CERTIFICATION_RESULT_ID, prenom2: null, prenom3: null }),
      ]);
    });

    it('leaves out the middle names of a deleted organization learner, as the creation does', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const organizationLearnerId = buildOrganizationLearner({
        middleName: 'Anne',
        thirdName: 'Elizabeth',
        deletedAt: new Date('2026-11-02T09:00:00Z'),
      }).id;
      const candidateId = databaseBuilder.factory.buildCertificationCandidate({ sessionId, organizationLearnerId }).id;
      const courseId = databaseBuilder.factory.buildCertificationCourse({ ...COURSE, sessionId, candidateId }).id;
      await databaseBuilder.commit();

      // when
      const deletedResults = await deletedResultRepository.find([
        { certificationResultId: CERTIFICATION_RESULT_ID, certificationCourseId: courseId },
      ]);

      // then
      expect(deletedResults).to.deep.equal([
        new DeletedResult({ ...HOLDER, idTechnique: CERTIFICATION_RESULT_ID, prenom2: null, prenom3: null }),
      ]);
    });

    it('ignores a deleted result without certification course', async function () {
      // when
      const deletedResults = await deletedResultRepository.find([
        { certificationResultId: CERTIFICATION_RESULT_ID, certificationCourseId: null },
      ]);

      // then
      expect(deletedResults).to.deep.equal([]);
    });
  });
});
