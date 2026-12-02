import { expect } from 'chai';
import sinon from 'sinon';

import { certificationCourseController } from '../../../../../src/certification/session-management/application/certification-course-controller.js';
import { CertificationCourseRejected } from '../../../../../src/certification/session-management/domain/events/CertificationCourseRejected.js';
import { usecases } from '../../../../../src/certification/session-management/domain/usecases/index.js';
import { CertificationCourseUnrejected } from '../../../../../src/shared/domain/events/deprecated/CertificationCourseUnrejected.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';

describe('Certification | Session Management | Unit | Application | Controller | Certification Course', function () {
  describe('reject', function () {
    it('should call the rejectCertificationCourse usecase', async function () {
      const rejectCertificationCourse = sinon.stub(usecases, 'rejectCertificationCourse');
      const certificationCourseId = 12;
      const juryId = 456;
      const certificationCourseRejectedEvent = new CertificationCourseRejected({ certificationCourseId, juryId });
      rejectCertificationCourse.withArgs({ certificationCourseId, juryId }).resolves(certificationCourseRejectedEvent);

      const request = {
        params: { certificationCourseId },
        auth: {
          credentials: { userId: juryId },
        },
      };

      const response = await certificationCourseController.reject(request, hFake);

      expect(rejectCertificationCourse).to.have.been.calledWithExactly({
        certificationCourseId,
        juryId,
      });
      expect(response.statusCode).to.equal(204);
    });
  });

  describe('unreject', function () {
    it('should call the unrejectCertificationCourse usecase', async function () {
      const unrejectCertificationCourse = sinon.stub(usecases, 'unrejectCertificationCourse');
      const certificationCourseId = 12;
      const juryId = 456;
      const certificationCourseRejectedEvent = new CertificationCourseUnrejected({ certificationCourseId, juryId });
      unrejectCertificationCourse
        .withArgs({ certificationCourseId, juryId })
        .resolves(certificationCourseRejectedEvent);

      const request = {
        params: { certificationCourseId },
        auth: {
          credentials: { userId: juryId },
        },
      };

      const response = await certificationCourseController.unreject(request, hFake);

      expect(unrejectCertificationCourse).to.have.been.calledWithExactly({
        certificationCourseId,
        juryId,
      });
      expect(response.statusCode).to.equal(204);
    });
  });

  describe('#updateJuryComment', function () {
    it('should updateJuryComment usecase', async function () {
      // given
      sinon.stub(usecases, 'updateJuryComment');
      const request = {
        auth: {
          credentials: {
            userId: 789,
          },
        },
        params: {
          certificationCourseId: 123,
        },
        payload: {
          data: {
            attributes: {
              'comment-by-jury': 'Tell me why',
            },
          },
        },
      };
      usecases.updateJuryComment.resolves();

      // when
      await certificationCourseController.updateJuryComment(request, hFake);

      // then
      expect(usecases.updateJuryComment).to.have.been.calledWithExactly({
        certificationCourseId: 123,
        assessmentResultCommentByJury: 'Tell me why',
        juryId: request.auth.credentials.userId,
      });
    });
  });

  describe('#update', function () {
    let certificationSerializer;
    const options = {
      method: 'PATCH',
      url: '/api/certification-courses/1245',
      params: {
        id: 4,
      },
      auth: {
        credentials: {
          userId: 54,
        },
      },
      payload: {
        data: {
          type: 'certifications',
          attributes: {
            id: '1',
            firstName: 'Phil',
            lastName: 'Defer',
            birthplace: 'Not here nor there',
            birthdate: '2020-01-01',
            status: 'rejected',
            birthCountry: 'Kazakhstan',
            birthINSEECode: '99505',
            birthPostalCode: '12345',
            sex: 'M',
          },
        },
      },
    };

    beforeEach(function () {
      certificationSerializer = {
        serializeFromCandidateIdentity: sinon.stub(),
        deserializeCertificationCandidateModificationCommand: sinon.stub(),
        deserialize: sinon.stub(),
      };
    });

    it('should modify the certification course candidate ', async function () {
      // given
      const candidateIdentity = domainBuilder.certification.sessionManagement.buildCandidateIdentity();
      sinon.stub(usecases, 'correctCandidateIdentityInCertificationCourse').resolves(candidateIdentity);
      certificationSerializer.deserializeCertificationCandidateModificationCommand.resolves({
        firstName: 'Phil',
        lastName: 'Defer',
        birthplace: 'Not here nor there',
        birthdate: '2020-01-01',
        userId: 54,
        certificationCourseId: 4,
        birthCountry: 'Kazakhstan',
        birthPostalCode: '12345',
        sex: 'M',
        birthINSEECode: '99505',
      });
      certificationSerializer.serializeFromCandidateIdentity.returns('ok');

      // when
      await certificationCourseController.update(options, hFake, { certificationSerializer });

      // then
      expect(usecases.correctCandidateIdentityInCertificationCourse).to.have.been.calledWithExactly({
        command: {
          firstName: 'Phil',
          lastName: 'Defer',
          birthplace: 'Not here nor there',
          birthdate: '2020-01-01',
          userId: 54,
          certificationCourseId: 4,
          birthCountry: 'Kazakhstan',
          birthPostalCode: '12345',
          sex: 'M',
          birthINSEECode: '99505',
        },
      });
    });

    context('when certification course was modified', function () {
      it('should serialize and return the corrected candidate identity', async function () {
        // given
        const candidateIdentity = domainBuilder.certification.sessionManagement.buildCandidateIdentity();
        sinon.stub(usecases, 'correctCandidateIdentityInCertificationCourse').resolves(candidateIdentity);
        certificationSerializer.deserializeCertificationCandidateModificationCommand.resolves({
          firstName: 'Phil',
          lastName: 'Defer',
          birthplace: 'Not here nor there',
          birthdate: '2020-01-01',
          userId: 54,
          certificationCourseId: 4,
          birthCountry: 'Kazakhstan',
          birthPostalCode: '12345',
          sex: 'M',
          birthINSEECode: '99505',
        });
        certificationSerializer.serializeFromCandidateIdentity.withArgs(candidateIdentity).returns('ok');

        // when
        const response = await certificationCourseController.update(options, hFake, { certificationSerializer });

        // then
        expect(response).to.deep.equal('ok');
      });
    });
  });
});
