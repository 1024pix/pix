import { expect } from 'chai';

import type {
  CertificationCourse,
  CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import { Session } from '../../../../../../src/certification/session-management/domain/models/Session.ts';
import * as sessionRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/session-repository.js';
import {
  ABORT_REASONS,
  CERTIFICATION_ASSESSMENT_STATES,
} from '../../../../../../src/certification/shared/domain/constants.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

type CertificationCourseRow = { id: number; updatedAt: Date; abortReason: string | null; isRejectedForFraud: boolean };
type AssessmentRow = { id: number; updatedAt: Date; state: string };
type SessionRow = {
  id: number;
  createdBy: number;
  certificationCenterId: number;
  certificationCenter: string;
  address: string;
  room: string;
  date: string;
  time: string;
  examiner: string;
  description: string | null;
  accessCode: string;
  invigilatorPassword: string;
  version: number;
};

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourseProps>) => CertificationCourse;
    buildSession: (data?: Partial<Session>) => Session;
  };
};

describe('Certification | Session-management | Integration | Infrastructure | Repository | Session', function () {
  describe('#get', function () {
    it('should return the session with its certification courses', async function () {
      // given
      const finalizedAt = new Date('2026-01-02');
      const publishedAt = new Date('2026-01-03');
      const firstCertificationStartedAt = new Date('2026-01-01T14:05:00Z');
      const creatorId = databaseBuilder.factory.buildUser().id;
      const certificationOfficerId = databaseBuilder.factory.buildUser().id;
      const certificationCenter = databaseBuilder.factory.buildCertificationCenter({ name: 'Centre des Anges' });
      const session = databaseBuilder.factory.buildSession({
        certificationCenterId: certificationCenter.id,
        certificationCenter: 'Centre des Anges',
        createdBy: creatorId,
        address: '1 rue des lauriers',
        room: 'Salle 2B',
        examiner: 'Louise',
        description: 'Une description',
        accessCode: 'BCDF23',
        invigilatorPassword: 'Y722GA',
        version: AlgorithmEngineVersion.V3,
        finalizedAt,
        publishedAt,
        assignedCertificationOfficerId: certificationOfficerId,
        examinerGlobalComment: 'Un commentaire',
        hasIncident: true,
        hasJoiningIssue: true,
        date: '2026-01-01',
        time: '14:00:00',
      });
      const candidate = databaseBuilder.factory.buildCertificationCandidate({ sessionId: session.id });
      const firstCertificationCourse = databaseBuilder.factory.buildCertificationCourse({
        sessionId: session.id,
        userId: candidate.userId,
        candidateId: candidate.id,
        version: AlgorithmEngineVersion.V3,
        abortReason: ABORT_REASONS.CANDIDATE,
        isRejectedForFraud: true,
        createdAt: firstCertificationStartedAt,
      });
      const firstAssessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: firstCertificationCourse.id,
        state: CERTIFICATION_ASSESSMENT_STATES.STARTED,
      });
      const secondCertificationCourse = databaseBuilder.factory.buildCertificationCourse({
        sessionId: session.id,
        version: AlgorithmEngineVersion.V2,
        abortReason: null,
        createdAt: new Date('2026-01-01T14:10:00Z'),
      });
      const secondAssessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: secondCertificationCourse.id,
        state: CERTIFICATION_ASSESSMENT_STATES.COMPLETED,
      });
      const otherSession = databaseBuilder.factory.buildSession();
      const otherCertificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId: otherSession.id });
      databaseBuilder.factory.buildAssessment({ certificationCourseId: otherCertificationCourse.id });
      await databaseBuilder.commit();

      // when
      const result = await sessionRepository.get({ id: session.id });

      // then
      expect(result).to.deep.equal(
        certificationDomainBuilder.sessionManagement.buildSession({
          id: session.id,
          certificationCenterId: certificationCenter.id,
          certificationCenterName: 'Centre des Anges',
          createdBy: creatorId,
          address: '1 rue des lauriers',
          room: 'Salle 2B',
          examiner: 'Louise',
          description: 'Une description',
          accessCode: 'BCDF23',
          invigilatorPassword: 'Y722GA',
          version: AlgorithmEngineVersion.V3,
          finalizedAt,
          publishedAt,
          assignedCertificationOfficerId: certificationOfficerId,
          firstCertificationStartedAt,
          examinerGlobalComment: 'Un commentaire',
          hasIncident: true,
          hasJoiningIssue: true,
          date: '2026-01-01',
          time: '14:00:00',
          certificationCourses: [
            certificationDomainBuilder.sessionManagement.buildCertificationCourse({
              id: firstCertificationCourse.id,
              sessionId: session.id,
              candidateId: candidate.id,
              version: AlgorithmEngineVersion.V3,
              abortReason: ABORT_REASONS.CANDIDATE,
              isRejectedForFraud: true,
              assessmentId: firstAssessment.id,
              assessmentState: CERTIFICATION_ASSESSMENT_STATES.STARTED,
            }),
            certificationDomainBuilder.sessionManagement.buildCertificationCourse({
              id: secondCertificationCourse.id,
              sessionId: session.id,
              candidateId: null,
              version: AlgorithmEngineVersion.V2,
              abortReason: null,
              assessmentId: secondAssessment.id,
              assessmentState: CERTIFICATION_ASSESSMENT_STATES.COMPLETED,
            }),
          ],
        }),
      );
    });

    it('should return the session without certification courses when none has started', async function () {
      // given
      const session = databaseBuilder.factory.buildSession();
      await databaseBuilder.commit();

      // when
      const result = await sessionRepository.get({ id: session.id });

      // then
      expect(result!.certificationCourses).to.deep.equal([]);
    });

    it('should return null when the session does not exist', async function () {
      // when
      const result = await sessionRepository.get({ id: 123456 });

      // then
      expect(result).to.equal(null);
    });
  });

  describe('#saveCertification', function () {
    it('should save the certification course and its assessment', async function () {
      // given
      const oldDate = new Date('2020-01-01');
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        abortReason: null,
        isRejectedForFraud: false,
        updatedAt: oldDate,
      });
      const assessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourse.id,
        state: CERTIFICATION_ASSESSMENT_STATES.STARTED,
        updatedAt: oldDate,
      });
      const otherCertificationCourse = databaseBuilder.factory.buildCertificationCourse({
        abortReason: null,
        isRejectedForFraud: false,
        updatedAt: oldDate,
      });
      const otherAssessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: otherCertificationCourse.id,
        state: CERTIFICATION_ASSESSMENT_STATES.STARTED,
        updatedAt: oldDate,
      });
      await databaseBuilder.commit();

      const certificationCourseToSave = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        id: certificationCourse.id,
        abortReason: ABORT_REASONS.TECHNICAL,
        isRejectedForFraud: true,
        assessmentId: assessment.id,
        assessmentState: CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_FINALIZATION,
      });

      // when
      await sessionRepository.saveCertification({ certificationCourse: certificationCourseToSave });

      // then
      const savedCertificationCourse = await knex<CertificationCourseRow>('certification-courses')
        .select('id', 'updatedAt', 'abortReason', 'isRejectedForFraud')
        .where({ id: certificationCourse.id })
        .first();
      const { updatedAt: savedCertificationCourseUpdatedAt, ...savedCertificationCourseData } =
        savedCertificationCourse!;
      expect(savedCertificationCourseData).to.deep.equal({
        id: certificationCourse.id,
        abortReason: ABORT_REASONS.TECHNICAL,
        isRejectedForFraud: true,
      });
      expect(savedCertificationCourseUpdatedAt).to.be.above(oldDate);

      const untouchedCertificationCourse = await knex<CertificationCourseRow>('certification-courses')
        .select('id', 'updatedAt', 'abortReason', 'isRejectedForFraud')
        .where({ id: otherCertificationCourse.id })
        .first();
      expect(untouchedCertificationCourse).to.deep.equal({
        id: otherCertificationCourse.id,
        updatedAt: oldDate,
        abortReason: null,
        isRejectedForFraud: false,
      });

      const savedAssessment = await knex<AssessmentRow>('assessments')
        .select('id', 'updatedAt', 'state')
        .where({ id: assessment.id })
        .first();
      expect(savedAssessment!.state).to.equal(CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_FINALIZATION);
      expect(savedAssessment!.updatedAt).to.be.above(oldDate);

      const untouchedAssessment = await knex<AssessmentRow>('assessments')
        .select('id', 'updatedAt', 'state')
        .where({ id: otherAssessment.id })
        .first();
      expect(untouchedAssessment).to.deep.equal({
        id: otherAssessment.id,
        updatedAt: oldDate,
        state: CERTIFICATION_ASSESSMENT_STATES.STARTED,
      });
    });
  });

  describe('#create', function () {
    it('should insert the session with the certification center name and return its id', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter({ name: 'Mon centre stylé' }).id;
      databaseBuilder.factory.buildCertificationCenter({ name: 'Un autre centre' });
      await databaseBuilder.commit();

      // when
      const sessionId = await sessionRepository.create({
        session: certificationDomainBuilder.sessionManagement.buildSession({
          id: null,
          certificationCenterId,
          certificationCenterName: null,
          createdBy: userId,
          address: '1 rue des lauriers',
          room: '2B',
          date: '2021-01-01',
          time: '14:00',
          examiner: 'Louise',
          description: 'coucou',
          accessCode: 'BCDF23',
          invigilatorPassword: 'INVIGI',
          version: AlgorithmEngineVersion.V3,
        }),
      });

      // then
      const sessionRow = await knex<SessionRow>('sessions')
        .select(
          'id',
          'createdBy',
          'certificationCenterId',
          'certificationCenter',
          'address',
          'room',
          'date',
          'time',
          'examiner',
          'description',
          'accessCode',
          'invigilatorPassword',
          'version',
        )
        .where({ id: sessionId })
        .first();
      expect(sessionRow).to.deep.equal({
        id: sessionId,
        createdBy: userId,
        certificationCenterId,
        certificationCenter: 'Mon centre stylé',
        address: '1 rue des lauriers',
        room: '2B',
        date: '2021-01-01',
        time: '14:00:00',
        examiner: 'Louise',
        description: 'coucou',
        accessCode: 'BCDF23',
        invigilatorPassword: 'INVIGI',
        version: AlgorithmEngineVersion.V3,
      });
    });
  });

  describe('#save', function () {
    it('should save the session information', async function () {
      // given
      const session = databaseBuilder.factory.buildSession({
        address: 'Ancienne adresse',
        room: 'Ancienne salle',
        date: '2020-01-01',
        time: '10:00:00',
        examiner: 'Ancien surveillant',
        description: 'Ancienne description',
      });
      const otherSession = databaseBuilder.factory.buildSession({ address: 'Adresse intacte' });
      await databaseBuilder.commit();

      // when
      await sessionRepository.save({
        session: certificationDomainBuilder.sessionManagement.buildSession({
          id: session.id,
          address: 'Nouvelle adresse',
          room: 'Nouvelle salle',
          date: '2027-03-04',
          time: '09:30',
          examiner: 'Nouveau surveillant',
          description: null,
        }),
      });

      // then
      const savedSession = await knex<SessionRow>('sessions')
        .select('address', 'room', 'date', 'time', 'examiner', 'description')
        .where({ id: session.id })
        .first();
      expect(savedSession).to.deep.equal({
        address: 'Nouvelle adresse',
        room: 'Nouvelle salle',
        date: '2027-03-04',
        time: '09:30:00',
        examiner: 'Nouveau surveillant',
        description: null,
      });
      const untouchedSession = await knex<SessionRow>('sessions')
        .select('address')
        .where({ id: otherSession.id })
        .first();
      expect(untouchedSession).to.deep.equal({ address: 'Adresse intacte' });
    });
  });
});
