import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationOfficer } from '../../../../../../src/certification/session-management/domain/models/CertificationOfficer.ts';
import { JurySession } from '../../../../../../src/certification/session-management/domain/models/JurySession.ts';
import * as jurySessionRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/jury-session-repository.ts';
import {
  CertificationIssueReportCategory,
  ImpactfulCategories,
  ImpactfulSubcategories,
} from '../../../../../../src/certification/shared/domain/models/CertificationIssueReportCategory.js';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { AssessmentResult } from '../../../../../../src/shared/domain/models/AssessmentResult.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Integration | Repository | JurySession', function () {
  describe('#get', function () {
    context('when id of session exists', function () {
      let sessionId: number;
      let certificationCenterId: number;
      let assignedCertificationOfficer: { id: number; firstName: string; lastName: string };
      let juryCommentAuthor: { id: number; firstName: string; lastName: string };

      beforeEach(function () {
        assignedCertificationOfficer = databaseBuilder.factory.buildUser({
          firstName: 'Pix',
          lastName: 'Doe',
        });
        juryCommentAuthor = databaseBuilder.factory.buildUser({
          firstName: 'Lili',
          lastName: 'Raton',
        });
        certificationCenterId = databaseBuilder.factory.buildCertificationCenter({ externalId: 'EXT_ID' }).id;
        sessionId = databaseBuilder.factory.buildSession({
          accessCode: 'GHKM26',
          assignedCertificationOfficerId: assignedCertificationOfficer.id,
          certificationCenterId,
          juryComment: 'Les mecs ils font des sessions de certif dans le jardin ??',
          juryCommentAuthorId: juryCommentAuthor.id,
          juryCommentedAt: new Date('2020-02-28T14:30:25Z'),
          hasIncident: true,
          hasJoiningIssue: true,
        }).id;

        return databaseBuilder.commit();
      });

      it('should return the session', async function () {
        // given
        const expectedJurySession = domainBuilder.buildJurySession({
          id: sessionId,
          certificationCenterName: 'Centre de certif Pix',
          certificationCenterType: 'SUP',
          certificationCenterId: certificationCenterId,
          certificationCenterExternalId: 'EXT_ID',
          address: '3 rue des églantines',
          room: 'B315',
          examiner: 'Ginette',
          date: '2020-01-15',
          time: '15:30:00',
          accessCode: 'GHKM26',
          description: 'La session se déroule dans le jardin',
          examinerGlobalComment: '',
          hasIncident: true,
          hasJoiningIssue: true,
          createdAt: new Date('2020-01-01'),
          finalizedAt: null,
          resultsSentToPrescriberAt: null,
          publishedAt: null,
          juryComment: 'Les mecs ils font des sessions de certif dans le jardin ??',
          juryCommentedAt: new Date('2020-02-28T14:30:25Z'),
          assignedCertificationOfficer: domainBuilder.buildCertificationOfficer({
            id: assignedCertificationOfficer.id,
            firstName: assignedCertificationOfficer.firstName,
            lastName: assignedCertificationOfficer.lastName,
          }),
          juryCommentAuthor: domainBuilder.buildCertificationOfficer({
            id: juryCommentAuthor.id,
            firstName: juryCommentAuthor.firstName,
            lastName: juryCommentAuthor.lastName,
          }),
          sessionStatus: new SessionStatus({ status: SESSION_STATUSES.IN_PROCESS }),
        });
        // when
        const jurySession = await jurySessionRepository.get({ id: sessionId });

        // then
        expect(jurySession).to.deepEqualInstance(expectedJurySession);
      });
    });

    context('when the session is published', function () {
      it('should allow downloading certificates when at least one certification is validated', async function () {
        // given
        const sessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date('2022-01-03') }).id;
        buildCertificationResultInSession({ sessionId, status: 'validated' });
        buildCertificationResultInSession({ sessionId, status: 'rejected' });
        await databaseBuilder.commit();

        // when
        const jurySession = await jurySessionRepository.get({ id: sessionId });

        // then
        expect(jurySession.canDownloadPdfCertificates).to.equal(true);
      });

      it('should not allow downloading certificates when no certification of the session is validated', async function () {
        // given
        const sessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date('2022-01-03') }).id;
        const anotherSessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date('2022-01-03') }).id;
        buildCertificationResultInSession({ sessionId, status: 'rejected' });
        buildCertificationResultInSession({ sessionId, status: 'cancelled' });
        buildCertificationResultInSession({ sessionId: anotherSessionId, status: 'validated' });
        await databaseBuilder.commit();

        // when
        const jurySession = await jurySessionRepository.get({ id: sessionId });

        // then
        expect(jurySession.canDownloadPdfCertificates).to.equal(false);
      });
    });

    context('when id of session does not exist', function () {
      it('should throw a NotFoundError', async function () {
        // when
        const error = await catchErr(jurySessionRepository.get)({ id: 12345 });

        // then
        expect(error).to.be.instanceOf(NotFoundError);
      });
    });
  });

  describe('#findPaginatedFiltered', function () {
    context('when there are Sessions in the database', function () {
      let sessionWithCertificationOfficerId: number;
      let sessionWithoutCertificationCenterId: number;

      beforeEach(function () {
        const assignedCertificationOfficerId = databaseBuilder.factory.buildUser({
          firstName: 'Pix',
          lastName: 'Doe',
        }).id;
        sessionWithCertificationOfficerId = databaseBuilder.factory.buildSession({ assignedCertificationOfficerId }).id;
        sessionWithoutCertificationCenterId = databaseBuilder.factory.buildSession({ certificationCenterId: null }).id;

        return databaseBuilder.commit();
      });

      it('should return an Array of Sessions', async function () {
        // given
        const filters = {};
        const page = { number: 1, size: 3 };
        const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 2 };

        // when
        const { jurySessions: matchingJurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({
          filters,
          page,
        });

        // then
        expect(matchingJurySessions).to.have.lengthOf(2);
        expect(matchingJurySessions[0]).to.be.an.instanceOf(JurySession);
        expect(pagination).to.deep.equal(expectedPagination);
      });

      it('should retrieve the assigned certification officer if there is one', async function () {
        // given
        const filters = {};
        const page = { number: 1, size: 3 };

        // when
        const { jurySessions: matchingJurySessions } = await jurySessionRepository.findPaginatedFiltered({
          filters,
          page,
        });

        // then
        const sessionWithOfficer = matchingJurySessions.find(({ id }) => id === sessionWithCertificationOfficerId);
        const anotherSession = matchingJurySessions.find(({ id }) => id === sessionWithoutCertificationCenterId);
        expect(sessionWithOfficer?.assignedCertificationOfficer).be.an.instanceOf(CertificationOfficer);
        expect(anotherSession?.assignedCertificationOfficer).not.be.an.instanceOf(CertificationOfficer);
      });
    });

    context('when there are lots of Sessions (> 10) in the database', function () {
      beforeEach(function () {
        for (let i = 0; i < 12; i++) {
          databaseBuilder.factory.buildSession();
        }
        return databaseBuilder.commit();
      });

      it('should return paginated matching Sessions', async function () {
        // given
        const filters = {};
        const page = { number: 1, size: 3 };
        const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 4, rowCount: 12 };

        // when
        const { jurySessions: matchingJurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({
          filters,
          page,
        });

        // then
        expect(matchingJurySessions).to.have.lengthOf(3);
        expect(pagination).to.deep.equal(expectedPagination);
      });
    });

    context('orders', function () {
      let firstPublishedSessionId: number;
      let secondPublishedSessionId: number;
      let firstFinalizedSessionId: number;
      let secondFinalizedSessionId: number;
      let firstCreatedSessionId: number;
      let secondCreatedSessionId: number;

      beforeEach(function () {
        firstPublishedSessionId = databaseBuilder.factory.buildSession({
          publishedAt: new Date('2020-01-01T00:00:00Z'),
          resultsSentToPrescriberAt: new Date('2020-01-01T00:00:00Z'),
        }).id;
        secondPublishedSessionId = databaseBuilder.factory.buildSession({
          publishedAt: new Date('2021-01-02T00:00:00Z'),
          resultsSentToPrescriberAt: new Date('2021-01-01T00:00:00Z'),
        }).id;
        firstFinalizedSessionId = databaseBuilder.factory.buildSession({
          finalizedAt: new Date('2020-01-02T00:00:00Z'),
        }).id;
        secondFinalizedSessionId = databaseBuilder.factory.buildSession({
          finalizedAt: new Date('2021-01-02T00:00:00Z'),
        }).id;
        firstCreatedSessionId = databaseBuilder.factory.buildSession({
          date: new Date('2020-01-02T00:00:00Z'),
        }).id;
        secondCreatedSessionId = databaseBuilder.factory.buildSession({
          date: new Date('2021-01-02T00:00:00Z'),
        }).id;

        return databaseBuilder.commit();
      });

      it('should order sessions by returning first created, then finalized and finally published, from newest to oldest', async function () {
        // given
        const filters = {};
        const page = { number: 1, size: 10 };

        // when
        const { jurySessions: matchingJurySessions } = await jurySessionRepository.findPaginatedFiltered({
          filters,
          page,
        });

        // then
        expect(matchingJurySessions[0].id).to.equal(secondCreatedSessionId);
        expect(matchingJurySessions[1].id).to.equal(firstCreatedSessionId);
        expect(matchingJurySessions[2].id).to.equal(secondFinalizedSessionId);
        expect(matchingJurySessions[3].id).to.equal(firstFinalizedSessionId);
        expect(matchingJurySessions[4].id).to.equal(secondPublishedSessionId);
        expect(matchingJurySessions[5].id).to.equal(firstPublishedSessionId);
      });
    });

    context('filters', function () {
      context('when there are ignored filters', function () {
        beforeEach(function () {
          databaseBuilder.factory.buildSession();
          databaseBuilder.factory.buildSession();

          return databaseBuilder.commit();
        });

        it('should ignore the filters and retrieve all certificationCenters', async function () {
          // given
          const filters = { foo: 1 };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 2 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({
            filters: filters as object,
            page,
          });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions).to.have.lengthOf(2);
        });
      });

      context('when there is a filter on the IDs', function () {
        let firstExpectedSession: { id: number };
        let secondExpectedSession: { id: number };

        beforeEach(function () {
          firstExpectedSession = databaseBuilder.factory.buildSession({ id: 121 });
          secondExpectedSession = databaseBuilder.factory.buildSession({ id: 333 });
          databaseBuilder.factory.buildSession({ id: 555 });

          return databaseBuilder.commit();
        });

        it('should apply the strict filter and return the appropriate results', async function () {
          // given
          const filters = { ids: [firstExpectedSession.id, secondExpectedSession.id] };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 2 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions.map(({ id }) => id)).to.have.members([firstExpectedSession.id, secondExpectedSession.id]);
        });
      });

      context('when there is a filter on the certificationCenterName', function () {
        let expectedSession: { id: number };

        beforeEach(function () {
          const certificationCenter = databaseBuilder.factory.buildCertificationCenter({
            name: 'Université des Laura en Folie !',
          });
          expectedSession = databaseBuilder.factory.buildSession({
            certificationCenter: certificationCenter.name,
            certificationCenterId: certificationCenter.id,
          });
          databaseBuilder.factory.buildSession();

          return databaseBuilder.commit();
        });

        it('should find sessions by part of their certification center name, in a case-insensitive way', async function () {
          // given
          const filters = { certificationCenterName: ' Des laURa' };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 1 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions[0].id).to.equal(expectedSession.id);
          expect(jurySessions).to.have.lengthOf(1);
        });
      });

      context('when there is a filter on the certificationCenterType', function () {
        let expectedSCOSession: { id: number };
        let expectedSUPSession: { id: number };
        let expectedPROSession: { id: number };

        beforeEach(function () {
          const certificationCenterSCO = databaseBuilder.factory.buildCertificationCenter({ type: 'SCO' });
          expectedSCOSession = databaseBuilder.factory.buildSession({
            certificationCenter: certificationCenterSCO.name,
            certificationCenterId: certificationCenterSCO.id,
          });

          const certificationCenterSUP = databaseBuilder.factory.buildCertificationCenter({ type: 'SUP' });
          expectedSUPSession = databaseBuilder.factory.buildSession({
            certificationCenter: certificationCenterSUP.name,
            certificationCenterId: certificationCenterSUP.id,
          });

          const certificationCenterPRO = databaseBuilder.factory.buildCertificationCenter({ type: 'PRO' });
          expectedPROSession = databaseBuilder.factory.buildSession({
            certificationCenter: certificationCenterPRO.name,
            certificationCenterId: certificationCenterPRO.id,
          });

          return databaseBuilder.commit();
        });

        it('should find sessions by part of their certification type', async function () {
          // given
          const filters = { certificationCenterType: 'SCO' };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 1 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions[0].id).to.equal(expectedSCOSession.id);
          expect(jurySessions).to.have.lengthOf(1);
        });

        it('should return all sessions if certification type filter is null', async function () {
          // given
          const filters = { certificationCenterType: null };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 3 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions.map(({ id }) => id)).to.have.members([
            expectedSCOSession.id,
            expectedSUPSession.id,
            expectedPROSession.id,
          ]);
        });
      });

      context('when there is a filter on the certificationCenterExternalId', function () {
        let expectedSession: { id: number };

        beforeEach(function () {
          const firstCertificationCenter = databaseBuilder.factory.buildCertificationCenter({
            externalId: 'EXTIDTEST',
          });
          expectedSession = databaseBuilder.factory.buildSession({
            certificationCenter: firstCertificationCenter.name,
            certificationCenterId: firstCertificationCenter.id,
          });

          const secondCertificationCenter = databaseBuilder.factory.buildCertificationCenter({
            externalId: 'wrongExtId',
          });
          databaseBuilder.factory.buildSession({
            certificationCenter: secondCertificationCenter.name,
            certificationCenterId: secondCertificationCenter.id,
          });

          const thirdCertificationCenter = databaseBuilder.factory.buildCertificationCenter({
            externalId: 'wrongExtId',
          });
          databaseBuilder.factory.buildSession({
            certificationCenter: thirdCertificationCenter.name,
            certificationCenterId: thirdCertificationCenter.id,
          });

          return databaseBuilder.commit();
        });

        it('should find sessions by their certification center externalId', async function () {
          // given
          const filters = { certificationCenterExternalId: 'EXTIDTEST' };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 1 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions[0].id).to.equal(expectedSession.id);
          expect(jurySessions).to.have.lengthOf(1);
        });

        it('should return all sessions if certification center external id filter is null', async function () {
          // given
          const filters = { certificationCenterExternalId: null };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 3 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions).to.have.lengthOf(3);
        });
      });

      context('when there is a filter regarding session status', function () {
        context('when there is a filter on created sessions', function () {
          let expectedSessionId: number;

          beforeEach(function () {
            expectedSessionId = databaseBuilder.factory.buildSession({ finalizedAt: null, publishedAt: null }).id;
            databaseBuilder.factory.buildSession({ finalizedAt: new Date('2020-01-01T00:00:00Z') });

            return databaseBuilder.commit();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = { status: SESSION_STATUSES.CREATED };
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(1);
            expect(jurySessions[0].id).to.equal(expectedSessionId);
          });
        });

        context('when there is a filter on started sessions', function () {
          let expectedSessionId: number;

          beforeEach(function () {
            expectedSessionId = databaseBuilder.factory.buildSession({
              createdAt: new Date(),
              finalizedAt: null,
              publishedAt: null,
            }).id;
            databaseBuilder.factory.buildSession({ finalizedAt: new Date('2020-01-01T00:00:00Z') });
            databaseBuilder.factory.buildCertificationCourse({
              sessionId: expectedSessionId,
              createdAt: new Date(),
            });
            return databaseBuilder.commit();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = { status: SESSION_STATUSES.STARTED };
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(1);
            expect(jurySessions[0].id).to.equal(expectedSessionId);
          });
        });

        context('when there is a filter on to_finalized sessions', function () {
          let expectedSessionId: number;
          let clock: sinon.SinonFakeTimers;

          beforeEach(function () {
            const now = new Date();
            const expiredDate = now.setDate(now.getDate() - 1);
            clock = sinon.useFakeTimers({ now: expiredDate, toFake: ['Date'] });

            expectedSessionId = databaseBuilder.factory.buildSession({
              createdAt: new Date(),
              finalizedAt: null,
              publishedAt: null,
            }).id;
            databaseBuilder.factory.buildSession({ finalizedAt: new Date('2020-01-01T00:00:00Z') });
            databaseBuilder.factory.buildCertificationCourse({
              sessionId: expectedSessionId,
              createdAt: new Date(),
            });
            return databaseBuilder.commit();
          });

          afterEach(function () {
            clock.restore();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = { status: SESSION_STATUSES.TO_FINALIZE };
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(1);
            expect(jurySessions[0].id).to.equal(expectedSessionId);
          });
        });

        context('when there is a filter on finalized sessions', function () {
          let expectedSessionId: number;

          beforeEach(function () {
            const someDate = new Date('2020-01-01T00:00:00Z');
            expectedSessionId = databaseBuilder.factory.buildSession({
              finalizedAt: someDate,
              publishedAt: null,
              assignedCertificationOfficerId: null,
            }).id;
            databaseBuilder.factory.buildSession({
              finalizedAt: someDate,
              publishedAt: someDate,
              assignedCertificationOfficerId: null,
            });

            return databaseBuilder.commit();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = { status: SESSION_STATUSES.FINALIZED };
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(1);
            expect(jurySessions[0].id).to.equal(expectedSessionId);
          });
        });

        context('when there is a filter on in process sessions', function () {
          let expectedSessionId: number;

          beforeEach(function () {
            const someDate = new Date('2020-01-01T00:00:00Z');
            const assignedCertificationOfficerId = databaseBuilder.factory.buildUser().id;
            expectedSessionId = databaseBuilder.factory.buildSession({
              finalizedAt: someDate,
              publishedAt: null,
              assignedCertificationOfficerId,
            }).id;
            databaseBuilder.factory.buildSession({ publishedAt: someDate, assignedCertificationOfficerId });

            return databaseBuilder.commit();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = { status: SESSION_STATUSES.IN_PROCESS };
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(1);
            expect(jurySessions[0].id).to.equal(expectedSessionId);
          });
        });

        context('when there is a filter on published sessions', function () {
          let expectedSessionId: number;

          beforeEach(function () {
            const someDate = new Date('2020-01-01T00:00:00Z');
            expectedSessionId = databaseBuilder.factory.buildSession({ publishedAt: someDate }).id;
            databaseBuilder.factory.buildSession({ publishedAt: null });

            return databaseBuilder.commit();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = { status: SESSION_STATUSES.PROCESSED };
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(1);
            expect(jurySessions[0].id).to.equal(expectedSessionId);
          });
        });
      });

      context('when there is a filter on the date', function () {
        let firstSession: { id: number };
        let secondSession: { id: number };
        let thirdSession: { id: number };

        beforeEach(function () {
          firstSession = databaseBuilder.factory.buildSession({ id: 121, date: '2026-01-01' });
          secondSession = databaseBuilder.factory.buildSession({ id: 333, date: '2026-01-03' });
          thirdSession = databaseBuilder.factory.buildSession({ id: 555, date: '2026-01-10' });

          return databaseBuilder.commit();
        });

        it('should return session between 2 differente date', async function () {
          // given
          const filters = { startDate: '2026-01-01', endDate: '2026-01-04' };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 2 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions.length).to.equal(2);
          expect(jurySessions.map(({ id }) => id)).to.have.members([firstSession.id, secondSession.id]);
        });

        it('should return session after 1 date', async function () {
          // given
          const filters = { startDate: '2026-01-03' };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 2 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions.map(({ id }) => id)).to.have.members([secondSession.id, thirdSession.id]);
        });
        it('should return session before 1 date', async function () {
          // given
          const filters = { endDate: '2026-01-03' };
          const page = { number: 1, size: 10 };
          const expectedPagination = { page: page.number, pageSize: page.size, pageCount: 1, rowCount: 2 };

          // when
          const { jurySessions, pagination } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

          // then
          expect(pagination).to.deep.equal(expectedPagination);
          expect(jurySessions.map(({ id }) => id)).to.have.members([firstSession.id, secondSession.id]);
        });
      });

      context('when there is a filter on the version', function () {
        context('when there is a filter on sessions version', function () {
          let expectedSessionId: number;

          beforeEach(function () {
            expectedSessionId = databaseBuilder.factory.buildSession({
              version: 3,
            }).id;
            databaseBuilder.factory.buildSession();

            return databaseBuilder.commit();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = { version: 3 };
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(1);
            expect(jurySessions[0].id).to.equal(expectedSessionId);
          });
        });

        context('when there is no filter on the version', function () {
          beforeEach(function () {
            databaseBuilder.factory.buildSession();
            databaseBuilder.factory.buildSession();

            return databaseBuilder.commit();
          });

          it('should apply the strict filter and return the appropriate results', async function () {
            // given
            const filters = {};
            const page = { number: 1, size: 10 };

            // when
            const { jurySessions } = await jurySessionRepository.findPaginatedFiltered({ filters, page });

            // then
            expect(jurySessions).to.have.lengthOf(2);
          });
        });
      });
    });
  });

  describe('#getCounters', function () {
    it('should count certifications still in progress', async function () {
      // given
      const currentSession = databaseBuilder.factory.buildSession();

      for (let i = 0; i < 15; i++) {
        const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId: currentSession.id });
        databaseBuilder.factory.buildAssessment({
          certificationCourseId: certificationCourse.id,
          type: Assessment.types.CERTIFICATION,
          state: i % 2 ? Assessment.states.STARTED : Assessment.states.COMPLETED,
        });
      }

      await databaseBuilder.commit();

      // when
      const jurySessionCounters = await jurySessionRepository.getCounters({ sessionId: currentSession.id });

      // then
      expect(jurySessionCounters.startedCertifications).to.equal(7);
    });

    it('should count certifications with failed scoring', async function () {
      // given
      const currentSession = databaseBuilder.factory.buildSession();

      for (let i = 0; i < 6; i++) {
        const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId: currentSession.id });
        const assessment = databaseBuilder.factory.buildAssessment({
          certificationCourseId: certificationCourse.id,
          type: Assessment.types.CERTIFICATION,
          state: Assessment.states.COMPLETED,
        });

        const assessmentResult = databaseBuilder.factory.buildAssessmentResult({
          assessmentId: assessment.id,
          status: i % 2 ? AssessmentResult.status.ERROR : AssessmentResult.status.VALIDATED,
        });

        databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
          lastAssessmentResultId: assessmentResult.id,
          certificationCourseId: certificationCourse.id,
        });
      }

      await databaseBuilder.commit();

      // when
      const jurySessionCounters = await jurySessionRepository.getCounters({ sessionId: currentSession.id });

      // then
      expect(jurySessionCounters.certificationsWithScoringError).to.equal(3);
    });

    it('should count all issue reports during the session', async function () {
      // given
      const currentSession = databaseBuilder.factory.buildSession();

      const certificationCourseWithoutReport = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithoutReport.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.COMPLETED,
      });

      const certificationCourseWithReportNotImpactfulOne = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithReportNotImpactfulOne.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.ENDED_BY_INVIGILATOR,
      });

      databaseBuilder.factory.buildCertificationIssueReport({
        certificationCourseId: certificationCourseWithReportNotImpactfulOne.id,
        category: CertificationIssueReportCategory.NON_BLOCKING_CANDIDATE_ISSUE,
      });

      const certificationCourseWithReportNotImpactfulTwo = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithReportNotImpactfulTwo.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.ENDED_BY_INVIGILATOR,
      });

      databaseBuilder.factory.buildCertificationIssueReport({
        certificationCourseId: certificationCourseWithReportNotImpactfulTwo.id,
        category: CertificationIssueReportCategory.NON_BLOCKING_TECHNICAL_ISSUE,
      });

      const certificationCourseWithImpactfulCategory = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithImpactfulCategory.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.ENDED_DUE_TO_FINALIZATION,
      });
      databaseBuilder.factory.buildCertificationIssueReport({
        certificationCourseId: certificationCourseWithImpactfulCategory.id,
        category: ImpactfulCategories[0],
      });

      await databaseBuilder.commit();

      // when
      const jurySessionCounters = await jurySessionRepository.getCounters({ sessionId: currentSession.id });

      // then
      expect(jurySessionCounters.issueReports).to.equal(3);
      expect(jurySessionCounters.impactfullIssueReports).to.equal(1);
    });

    it('should count all issue reports with impacts for the candidates', async function () {
      // given
      const currentSession = databaseBuilder.factory.buildSession();

      const certificationCourseWithoutReport = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithoutReport.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.COMPLETED,
      });

      const certificationCourseWithReportNotImpactfulOne = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithReportNotImpactfulOne.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.ENDED_BY_INVIGILATOR,
      });

      databaseBuilder.factory.buildCertificationIssueReport({
        certificationCourseId: certificationCourseWithoutReport.id,
        category: CertificationIssueReportCategory.NON_BLOCKING_CANDIDATE_ISSUE,
      });

      const certificationCourseWithImpactfulCategory = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithImpactfulCategory.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.ENDED_DUE_TO_FINALIZATION,
      });
      databaseBuilder.factory.buildCertificationIssueReport({
        certificationCourseId: certificationCourseWithImpactfulCategory.id,
        category: ImpactfulCategories[0],
      });

      const certificationCourseWithImpactfulSubCategory = databaseBuilder.factory.buildCertificationCourse({
        sessionId: currentSession.id,
      });
      databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourseWithImpactfulSubCategory.id,
        type: Assessment.types.CERTIFICATION,
        state: Assessment.states.ENDED_BY_INVIGILATOR,
      });
      databaseBuilder.factory.buildCertificationIssueReport({
        certificationCourseId: certificationCourseWithImpactfulSubCategory.id,
        subcategory: ImpactfulSubcategories[0],
      });

      await databaseBuilder.commit();

      // when
      const jurySessionCounters = await jurySessionRepository.getCounters({ sessionId: currentSession.id });

      // then
      // TODO : on est en train de tester ici le read-model, il faut plutot creer le fichier de tests du read model
      // et ce test restera au vert
      expect(jurySessionCounters.impactfullIssueReports).to.equal(2);
    });
  });

  describe('#assignCertificationOfficer', function () {
    context('when assignedCertificationOfficerId provided does exist', function () {
      context('when sessionId does not exist', function () {
        it("should update the session's assignCertificationOfficer", async function () {
          // given
          const sessionId = databaseBuilder.factory.buildSession({ assignedCertificationOfficerId: null }).id;
          const assignedCertificationOfficerId = databaseBuilder.factory.buildUser().id;
          await databaseBuilder.commit();

          // when
          await jurySessionRepository.assignCertificationOfficer({
            id: sessionId,
            assignedCertificationOfficerId,
          });

          // then
          const updatedSession = await knex('sessions')
            .where({ id: sessionId })
            .first<{ assignedCertificationOfficerId: number }>('assignedCertificationOfficerId');

          expect(updatedSession.assignedCertificationOfficerId).to.equal(assignedCertificationOfficerId);
        });
      });
    });

    context('when assignedCertificationOfficerId provided does not exist', function () {
      it('should return a Not found error', async function () {
        // given
        const sessionId = databaseBuilder.factory.buildSession({ assignedCertificationOfficerId: null }).id;
        const assignedCertificationOfficerId = databaseBuilder.factory.buildUser().id;
        await databaseBuilder.commit();
        const unknownUserId = assignedCertificationOfficerId + 1;

        // when
        const error = await catchErr(jurySessionRepository.assignCertificationOfficer)({
          id: sessionId,
          assignedCertificationOfficerId: unknownUserId,
        });

        // then
        expect(error).to.be.instanceOf(NotFoundError);
        expect(error.message).to.equal(`L'utilisateur d'id ${unknownUserId} n'existe pas`);
      });
    });

    context('when sessionId does not exist', function () {
      it('should return a Not found error', async function () {
        // given
        const sessionId = databaseBuilder.factory.buildSession({ assignedCertificationOfficerId: null }).id;
        const assignedCertificationOfficerId = databaseBuilder.factory.buildUser().id;
        await databaseBuilder.commit();
        const unknownSessionId = sessionId + 1;

        // when
        const error = await catchErr(jurySessionRepository.assignCertificationOfficer)({
          id: unknownSessionId,
          assignedCertificationOfficerId,
        });

        // then
        expect(error).to.be.instanceOf(NotFoundError);
        expect(error.message).to.equal(`La session d'id ${unknownSessionId} n'existe pas.`);
      });
    });
  });
});

function buildCertificationResultInSession({ sessionId, status }: { sessionId: number; status: string }) {
  const userId = databaseBuilder.factory.buildUser().id;
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId, userId }).id;
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({ status }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId,
    sessionId,
    certificationCourseId,
  });
}
