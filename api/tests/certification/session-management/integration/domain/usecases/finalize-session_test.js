import { expect } from 'chai';
import sinon from 'sinon';

import {
  SessionAlreadyFinalizedError,
  SessionWithMissingAbortReasonError,
  SessionWithoutStartedCertificationError,
} from '../../../../../../src/certification/session-management/domain/errors.js';
import { usecases } from '../../../../../../src/certification/session-management/domain/usecases/index.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { featureToggles } from '../../../../../../src/shared/infrastructure/feature-toggles/index.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session Management | Integration | Domain | UseCase | Finalize Session ', function () {
  const hasIncident = true;
  const hasJoiningIssue = true;
  const examinerGlobalComment = 'Le meilleur global comment de tous les temps';
  let sessionId;
  const now = new Date('2026-01-01');
  const oldDate = new Date('2020-01-01');

  beforeEach(function () {
    sinon.useFakeTimers({ now, toFake: ['Date'] });
  });

  context('when session does not exist', function () {
    it('throws a NotFound error', async function () {
      const err = await catchErr(usecases.finalizeSession)({
        sessionId: 1234,
        hasIncident,
        hasJoiningIssue,
        examinerGlobalComment,
        certificationReports: [],
      });

      expect(err).to.deepEqualInstance(new NotFoundError('Session introuvable : id 1234'));
    });
  });

  context('when session exists', function () {
    context('when session is already finalized', function () {
      it('throws an SessionAlreadyFinalizedError', async function () {
        sessionId = databaseBuilder.factory.buildSession({ finalizedAt: new Date() }).id;
        await databaseBuilder.commit();

        const err = await catchErr(usecases.finalizeSession)({
          sessionId,
          hasIncident,
          hasJoiningIssue,
          examinerGlobalComment,
          certificationReports: [],
        });

        expect(err).to.deepEqualInstance(new SessionAlreadyFinalizedError());
      });
    });

    context('when session is not finalized yet', function () {
      let sessionData;
      let certificationCenterId;
      beforeEach(function () {
        sessionData = {
          examinerGlobalComment: null,
          hasIncident: false,
          hasJoiningIssue: false,
          certificationCenterName: 'Some certification center name',
          createdBy: null,
          address: '1 rue des lauriers',
          room: 'Salle 2B',
          date: '2017-12-08',
          time: '14:30:00',
          examiner: 'Louise',
          description: 'Une description',
          accessCode: 'BCDF23',
          invigilatorPassword: 'Y722GA',
          version: 3,
          publishedAt: null,
          assignedCertificationOfficerId: null,
        };
        certificationCenterId = databaseBuilder.factory.buildCertificationCenter({
          name: sessionData.certificationCenterName,
        }).id;
        sessionId = databaseBuilder.factory.buildSession({
          ...sessionData,
          certificationCenterId,
          certificationCenter: sessionData.certificationCenterName,
          finalizedAt: null,
        }).id;
        return databaseBuilder.commit();
      });

      context('when session has not started', function () {
        it('throws an SessionWithoutStartedCertificationError', async function () {
          const err = await catchErr(usecases.finalizeSession)({
            sessionId,
            hasIncident,
            hasJoiningIssue,
            examinerGlobalComment,
            certificationReports: [],
          });

          expect(err).to.deepEqualInstance(new SessionWithoutStartedCertificationError());
        });
      });

      context('when session happened', function () {
        let certificationReports;
        let certificationCourseIdForCompleted, certificationCourseIdForNotCompletedWithAbortReason;
        beforeEach(function () {
          certificationReports = [];
          certificationCourseIdForCompleted = databaseBuilder.factory.buildCertificationCourse({
            sessionId,
            abortReason: null,
            version: 3,
            updatedAt: oldDate,
          }).id;
          databaseBuilder.factory.buildAssessment({
            id: 1,
            state: Assessment.states.COMPLETED,
            certificationCourseId: certificationCourseIdForCompleted,
            updatedAt: new Date('2021-10-29'),
          });
          certificationReports.push(
            domainBuilder.buildCertificationReport({
              certificationCourseId: certificationCourseIdForCompleted,
              abortReason: null,
              isCompleted: true,
            }),
          );
          certificationCourseIdForNotCompletedWithAbortReason = databaseBuilder.factory.buildCertificationCourse({
            sessionId,
            version: 3,
            abortReason: 'candidate',
            updatedAt: oldDate,
          }).id;
          databaseBuilder.factory.buildAssessment({
            id: 2,
            state: Assessment.states.STARTED,
            certificationCourseId: certificationCourseIdForNotCompletedWithAbortReason,
            updatedAt: new Date('2021-10-29'),
          });
          certificationReports.push(
            domainBuilder.buildCertificationReport({
              certificationCourseId: certificationCourseIdForNotCompletedWithAbortReason,
              abortReason: 'candidate',
              isCompleted: false,
            }),
          );
        });

        context('when some certifications tests not completed do not have an abort reason in the report', function () {
          it('throws an SessionWithMissingAbortReasonError', async function () {
            const certificationCourseIdForNotCompletedWithoutAbortReason =
              databaseBuilder.factory.buildCertificationCourse({
                sessionId,
              }).id;
            databaseBuilder.factory.buildAssessment({
              state: Assessment.states.STARTED,
              certificationCourseId: certificationCourseIdForNotCompletedWithoutAbortReason,
            });
            certificationReports.push(
              domainBuilder.buildCertificationReport({
                certificationCourseId: certificationCourseIdForNotCompletedWithoutAbortReason,
                abortReason: null,
                isCompleted: true,
              }),
            );
            await databaseBuilder.commit();

            const err = await catchErr(usecases.finalizeSession)({
              sessionId,
              hasIncident,
              hasJoiningIssue,
              examinerGlobalComment,
              certificationReports,
            });

            expect(err).to.deepEqualInstance(new SessionWithMissingAbortReasonError());
          });
        });

        context('success case', function () {
          it('finalizes the session and the related certifications, also unaborts any completed certifications', async function () {
            const certificationCourseIdToUnabort = databaseBuilder.factory.buildCertificationCourse({
              sessionId,
              abortReason: 'technical',
              version: 3,
              updatedAt: oldDate,
            }).id;
            databaseBuilder.factory.buildAssessment({
              id: 3,
              state: Assessment.states.COMPLETED,
              certificationCourseId: certificationCourseIdToUnabort,
              updatedAt: new Date('2021-10-29'),
            });
            certificationReports.push(
              domainBuilder.buildCertificationReport({
                certificationCourseId: certificationCourseIdToUnabort,
                abortReason: 'technical',
                isCompleted: false,
              }),
            );
            await databaseBuilder.commit();

            const finalizedSession = await usecases.finalizeSession({
              sessionId,
              hasIncident,
              hasJoiningIssue,
              examinerGlobalComment,
              certificationReports,
            });

            expect(finalizedSession).to.deepEqualInstance(
              domainBuilder.certification.sessionManagement.buildSession({
                ...sessionData,
                id: sessionId,
                certificationCenterId,
                firstCertificationStartedAt: new Date('2022-01-01'),
                finalizedAt: now,
                examinerGlobalComment,
                hasIncident,
                hasJoiningIssue,
                certificationCourses: [
                  domainBuilder.certification.sessionManagement.buildCertificationCourse({
                    sessionId,
                    id: certificationCourseIdForCompleted,
                    abortReason: null,
                    assessmentId: 1,
                    assessmentState: Assessment.states.COMPLETED,
                    version: 3,
                  }),
                  domainBuilder.certification.sessionManagement.buildCertificationCourse({
                    sessionId,
                    id: certificationCourseIdForNotCompletedWithAbortReason,
                    abortReason: 'candidate',
                    assessmentId: 2,
                    assessmentState: Assessment.states.ENDED_DUE_TO_FINALIZATION,
                    version: 3,
                  }),
                  domainBuilder.certification.sessionManagement.buildCertificationCourse({
                    sessionId,
                    id: certificationCourseIdToUnabort,
                    abortReason: null,
                    assessmentId: 3,
                    assessmentState: Assessment.states.COMPLETED,
                    version: 3,
                  }),
                ],
              }),
            );
            const sessionFromDB = await knex('sessions')
              .select('finalizedAt', 'hasJoiningIssue', 'hasIncident', 'examinerGlobalComment')
              .first();
            expect(sessionFromDB).to.deep.equal({
              hasIncident,
              hasJoiningIssue,
              examinerGlobalComment,
              finalizedAt: now,
            });
            const certificationCoursesFromDB = await knex('certification-courses')
              .select('updatedAt', 'abortReason')
              .orderBy('id');
            expect(certificationCoursesFromDB.map(({ abortReason }) => abortReason)).to.deep.equal([
              null,
              'candidate',
              null,
            ]);
            certificationCoursesFromDB.forEach(({ updatedAt }) => expect(updatedAt).to.be.above(oldDate));
            const assessmentStatesFromDB = await knex('assessments').pluck('state').orderBy('id');
            expect(assessmentStatesFromDB).to.deep.equal([
              Assessment.states.COMPLETED,
              Assessment.states.ENDED_DUE_TO_FINALIZATION,
              Assessment.states.COMPLETED,
            ]);
          });

          context('when FT writeNewCertificationResults is enabled', function () {
            it('creates a pending certification result for each certification of the session', async function () {
              // given
              await featureToggles.set('writeNewCertificationResults', true);
              await databaseBuilder.commit();

              // when
              await usecases.finalizeSession({
                sessionId,
                hasIncident,
                hasJoiningIssue,
                examinerGlobalComment,
                certificationReports,
              });

              // then
              const pendingResults = await knex('certification_results')
                .select('certification_results.status', 'user_certification_results.certificationCourseId')
                .join(
                  'user_certification_results',
                  'user_certification_results.certificationResultId',
                  'certification_results.id',
                )
                .where('user_certification_results.sessionId', sessionId)
                .orderBy('user_certification_results.certificationCourseId');
              expect(pendingResults).to.deep.equal([
                { status: 'pending', certificationCourseId: certificationCourseIdForCompleted },
                { status: 'pending', certificationCourseId: certificationCourseIdForNotCompletedWithAbortReason },
              ]);
            });
          });

          context('when FT writeNewCertificationResults is disabled', function () {
            it('does not create any certification result', async function () {
              // given
              await featureToggles.set('writeNewCertificationResults', false);
              await databaseBuilder.commit();

              // when
              await usecases.finalizeSession({
                sessionId,
                hasIncident,
                hasJoiningIssue,
                examinerGlobalComment,
                certificationReports,
              });

              // then
              const certificationResults = await knex('certification_results').select('id');
              expect(certificationResults).to.have.lengthOf(0);
            });
          });
        });
      });
    });
  });
});
