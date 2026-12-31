import type { UUID } from 'node:crypto';

import { expect } from 'chai';
import sinon from 'sinon';

import { DeleteCertificatesFromCpfEventHandler } from '../../../../../../src/certification/cpf/application/jobs/delete-certificates-from-cpf.event-handler.ts';
import {
  CertificationResultsDeletedEvent,
  type DeletedCertificationResult,
} from '../../../../../../src/shared/domain/events/CertificationResultsDeletedEvent.ts';
import { featureToggles } from '../../../../../../src/shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { sftpClient } from '../../../../../../src/shared/infrastructure/utils/sftp/sftp-client.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { findDeletionFluxViolations } from '../../../tooling/flux-validator.ts';

const JOB_ID = '6e3c7378-1110-497a-0110-dc405f903ed9';
const DELETED_AT = new Date('2026-12-28T10:00:00Z');
const SENT_ID = '00000000-0000-4000-8000-000000000001';
const EXCLUDED_ID = '00000000-0000-4000-8000-000000000002';
const NEVER_SENT_ID = '00000000-0000-4000-8000-000000000003';
const NOW_INVALID_ID = '00000000-0000-4000-8000-000000000004';
const WITHOUT_COURSE_ID = '00000000-0000-4000-8000-000000000005';

describe('Certification | CPF | Integration | Application | Jobs | delete-certificates-from-cpf', function () {
  it('listens to the certification results deletion event', function () {
    expect(new DeleteCertificatesFromCpfEventHandler().eventName).to.equal(CertificationResultsDeletedEvent.eventName);
  });

  describe('#handle', function () {
    let sessionId: number;
    let uploadFile: sinon.SinonStub;

    beforeEach(function () {
      sinon.stub(logger, 'info');
      sinon.stub(logger, 'warn');
      uploadFile = sinon.stub(sftpClient, 'uploadFile').resolves();
      sessionId = databaseBuilder.factory.buildSession().id;
    });

    it('uploads the deletion of the certifications sent to the CPF, and logs the summary', async function () {
      // given
      await featureToggles.set('sendCertificatesToCpf', true);
      const deletedCertificationResults = [
        buildDeletedResult({ id: SENT_ID, status: 'sent' }),
        buildDeletedResult({ id: EXCLUDED_ID, status: 'excluded' }),
        buildDeletedResult({ id: NEVER_SENT_ID }),
      ];
      await databaseBuilder.commit();

      // when
      await handle(deletedCertificationResults);

      // then
      const remotePath = `/depot/EXTPC5GIPPICS_${JOB_ID}_20261228100000.xml`;
      expect(uploadFile).to.have.been.calledOnceWith({
        connection: { host: 'sftp.cpf.test', port: 2222, username: 'pix', privateKey: 'private-key' },
        content: sinon.match.string,
        remotePath,
      });
      const { content } = uploadFile.firstCall.args[0] as { content: string };
      expect(findDeletionFluxViolations(content)).to.deep.equal([]);
      expect(content.match(/(?<=<cpf:idTechnique>)[^<]*/g)).to.deep.equal([SENT_ID]);
      expect(logger.info).to.have.been.calledOnceWithExactly(
        {
          event: 'cpf-deletion',
          sessionId,
          idFlux: JOB_ID,
          deletedCount: 3,
          previouslySentCount: 1,
          declaredCount: 1,
          excludedResults: [],
          notFoundIds: [],
          remotePath,
        },
        'Deletion of the certifications of the session sent to the CPF',
      );
      sinon.assert.notCalled(logger.warn as sinon.SinonStub);
    });

    it('warns about the certifications sent to the CPF whose deletion could not be sent', async function () {
      // given
      await featureToggles.set('sendCertificatesToCpf', true);
      const deletedCertificationResults = [
        buildDeletedResult({ id: SENT_ID, status: 'sent' }),
        buildDeletedResult({ id: NOW_INVALID_ID, status: 'sent', lastName: 'Summers2' }),
        { ...buildDeletedResult({ id: WITHOUT_COURSE_ID, status: 'sent' }), certificationCourseId: null },
      ];
      await databaseBuilder.commit();

      // when
      await handle(deletedCertificationResults);

      // then
      const { content } = uploadFile.firstCall.args[0] as { content: string };
      expect(content.match(/(?<=<cpf:idTechnique>)[^<]*/g)).to.deep.equal([SENT_ID]);
      sinon.assert.notCalled(logger.info as sinon.SinonStub);
      expect(logger.warn).to.have.been.calledOnceWithExactly(
        {
          event: 'cpf-deletion',
          sessionId,
          idFlux: JOB_ID,
          deletedCount: 3,
          previouslySentCount: 3,
          declaredCount: 1,
          excludedResults: [
            {
              certificationResultId: NOW_INVALID_ID,
              reasons: ["nomNaissance: Invalid string: must match pattern /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/"],
            },
          ],
          notFoundIds: [WITHOUT_COURSE_ID],
          remotePath: `/depot/EXTPC5GIPPICS_${JOB_ID}_20261228100000.xml`,
        },
        'Some deleted certifications are still known to the CPF: their deletion could not be sent',
      );
    });

    it('uploads nothing when no deleted certification was sent to the CPF', async function () {
      // given
      await featureToggles.set('sendCertificatesToCpf', true);
      const deletedCertificationResults = [buildDeletedResult({ id: NEVER_SENT_ID })];
      await databaseBuilder.commit();

      // when
      await handle(deletedCertificationResults);

      // then
      sinon.assert.notCalled(uploadFile);
      sinon.assert.notCalled(logger.warn as sinon.SinonStub);
      expect(logger.info).to.have.been.calledOnceWithExactly(
        sinon.match({ previouslySentCount: 0, declaredCount: 0, remotePath: null }),
        'No deletion to send to the CPF: no deleted certification had been sent',
      );
    });

    it('uploads nothing and logs the skipped deletions when the feature toggle is disabled', async function () {
      // given
      await featureToggles.set('sendCertificatesToCpf', false);
      const deletedCertificationResults = [buildDeletedResult({ id: SENT_ID, status: 'sent' })];
      await databaseBuilder.commit();

      // when
      await handle(deletedCertificationResults);

      // then
      sinon.assert.notCalled(uploadFile);
      sinon.assert.notCalled(logger.info as sinon.SinonStub);
      expect(logger.warn).to.have.been.calledOnceWithExactly(
        {
          event: 'cpf-deletion-skipped',
          sessionId,
          deletedAt: DELETED_AT,
          deletedCertificationResults,
        },
        'Deletion not sent to the CPF: the feature toggle sendCertificatesToCpf is disabled',
      );
    });

    async function handle(deletedCertificationResults: DeletedCertificationResult[]) {
      const { payload } = new CertificationResultsDeletedEvent({
        sessionId,
        deletedAt: DELETED_AT,
        deletedCertificationResults,
      });
      await new DeleteCertificatesFromCpfEventHandler().handle({ data: payload, jobId: JOB_ID });
    }

    function buildDeletedResult({
      id,
      status,
      lastName = 'Summers',
    }: {
      id: UUID;
      status?: 'sent' | 'excluded';
      lastName?: string;
    }): DeletedCertificationResult {
      if (status) databaseBuilder.factory.buildCpfSending({ certificationResultId: id, status });
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        sessionId,
        lastName,
        firstName: 'Buffy',
        birthdate: '1981-01-19',
        birthINSEECode: '75115',
        createdAt: new Date('2026-11-01T09:00:00Z'),
      });
      return { certificationResultId: id, certificationCourseId: certificationCourse.id };
    }
  });
});
