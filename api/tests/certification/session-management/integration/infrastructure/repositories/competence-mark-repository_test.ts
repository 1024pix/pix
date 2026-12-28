import { expect } from 'chai';

import * as competenceMarkRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/competence-mark-repository.ts';
import { CompetenceMark } from '../../../../../../src/certification/shared/domain/models/CompetenceMark.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

// The types of the JS builders are inferred from their default values: attributes without one (id, assessmentId…) are missing.
type LooseBuilder = ((attributes?: Record<string, unknown>) => { id: number }) & {
  last: (attributes?: Record<string, unknown>) => { id: number };
};
const factory = databaseBuilder.factory as unknown as Record<string, LooseBuilder>;
const buildCompetenceMark = domainBuilder.buildCompetenceMark as (data: Record<string, unknown>) => CompetenceMark;

describe('Certification | Session-management | Integration | Infrastructure | Repositories | competence-mark-repository', function () {
  describe('#findByCertificationCourseId', function () {
    it('should return an empty array when there are no competence-marks for a certificationCourseId', async function () {
      // given
      const certificationCourseId = factory.buildCertificationCourse().id;
      const assessmentId = factory.buildAssessment({ certificationCourseId }).id;
      factory.buildAssessmentResult.last({ certificationCourseId, assessmentId });
      factory.buildCompetenceMark();
      await databaseBuilder.commit();

      // when
      const competenceMarks = await competenceMarkRepository.findByCertificationCourseId({ certificationCourseId });

      // then
      expect(competenceMarks).to.deep.equal([]);
    });

    it('should return all competence-marks for a certificationCourseId', async function () {
      // given
      const certificationCourseId = factory.buildCertificationCourse().id;
      const assessmentId = factory.buildAssessment({ certificationCourseId }).id;
      const assessmentResultId = factory.buildAssessmentResult.last({ certificationCourseId, assessmentId }).id;
      const anotherAssessmentResultId = factory.buildAssessmentResult().id;
      [
        {
          id: 1,
          score: 13,
          level: 2,
          area_code: '4',
          competence_code: '4.2',
          competenceId: 'recABC',
          assessmentResultId,
        },
        {
          id: 2,
          score: 10,
          level: 1,
          area_code: '3',
          competence_code: '3.1',
          competenceId: 'recDEF',
          assessmentResultId: anotherAssessmentResultId,
        },
        {
          id: 3,
          score: 24,
          level: 3,
          area_code: '3',
          competence_code: '3.1',
          competenceId: 'recGHI',
          assessmentResultId,
        },
      ].forEach((mark) => {
        factory.buildCompetenceMark(mark);
      });
      const expectedCompetenceMarks = [
        buildCompetenceMark({
          id: 1,
          score: 13,
          level: 2,
          area_code: '4',
          competence_code: '4.2',
          competenceId: 'recABC',
          assessmentResultId,
        }),
        buildCompetenceMark({
          id: 3,
          score: 24,
          level: 3,
          area_code: '3',
          competence_code: '3.1',
          competenceId: 'recGHI',
          assessmentResultId,
        }),
      ];
      await databaseBuilder.commit();

      // when
      const competenceMarks = await competenceMarkRepository.findByCertificationCourseId({ certificationCourseId });

      // then
      expect(competenceMarks[0]).to.be.instanceOf(CompetenceMark);
      expect(competenceMarks).to.deep.equal(expectedCompetenceMarks);
    });

    it('should only take into account competence-marks of the latest assessment-results if there are more than one', async function () {
      // given
      const certificationCourseId = factory.buildCertificationCourse({}).id;
      const assessmentId = factory.buildAssessment({ certificationCourseId }).id;
      const olderAssessmentResultId = factory.buildAssessmentResult({
        assessmentId,
        createdAt: new Date('2020-01-01'),
      }).id;
      const latestAssessmentResult = factory.buildAssessmentResult.last({
        certificationCourseId,
        assessmentId,
        createdAt: new Date('2021-01-01'),
      }).id;
      [
        {
          id: 1,
          score: 13,
          level: 2,
          area_code: '4',
          competence_code: '4.2',
          competenceId: 'recXYZ',
          assessmentResultId: olderAssessmentResultId,
        },
      ].forEach((mark) => {
        factory.buildCompetenceMark(mark);
      });
      const expectedCompetenceMarks = [
        {
          id: 4,
          score: 13,
          level: 2,
          area_code: '4',
          competence_code: '4.2',
          competenceId: 'recABC',
          assessmentResultId: latestAssessmentResult,
        },
        {
          id: 5,
          score: 10,
          level: 1,
          area_code: '3',
          competence_code: '3.1',
          competenceId: 'recDEF',
          assessmentResultId: latestAssessmentResult,
        },
        {
          id: 6,
          score: 24,
          level: 3,
          area_code: '3',
          competence_code: '3.1',
          competenceId: 'recGHI',
          assessmentResultId: latestAssessmentResult,
        },
      ].map((mark) => {
        factory.buildCompetenceMark(mark);
        return buildCompetenceMark(mark);
      });
      await databaseBuilder.commit();

      // when
      const competenceMarks = await competenceMarkRepository.findByCertificationCourseId({ certificationCourseId });

      // then
      expect(competenceMarks).to.deep.equal(expectedCompetenceMarks);
    });
  });
});
