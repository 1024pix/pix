import { expect } from 'chai';
import sinon from 'sinon';

import { ExportCertificationChallengeCapacitiesJobController } from '../../../../../../src/certification/evaluation/application/jobs/export-certification-challenge-capacities-job-controller.ts';
import { ExportCertificationChallengeCapacitiesJob } from '../../../../../../src/certification/evaluation/domain/models/ExportCertificationChallengeCapacitiesJob.ts';
import { usecases } from '../../../../../../src/certification/evaluation/domain/usecases/index.js';
import {
  CORRELATION_METADATA,
  executeInContext,
  getInContext,
} from '../../../../../../src/shared/infrastructure/execution-context-manager.js';

describe('Unit | Certification | Evaluation | Application | jobs | ExportCertificationChallengeCapacitiesJobController', function () {
  const certificationCourseId = 123;
  const capacities = [{ certificationChallengeId: 11, answerId: 21, capacity: 0.5 }];
  const data = { certificationCourseId, scoredAt: '2026-12-22T10:00:00.000Z', capacities };

  it('should export the capacities of the scoring, with its date restored', async function () {
    // given
    const exportCertificationChallengeCapacities = sinon.stub(usecases, 'exportCertificationChallengeCapacities');

    // when
    await new ExportCertificationChallengeCapacitiesJobController().handle({ data });

    // then
    expect(exportCertificationChallengeCapacities.calledOnce).to.equal(true);
    const [{ scoring }] = exportCertificationChallengeCapacities.firstCall.args as [
      { scoring: ExportCertificationChallengeCapacitiesJob },
    ];
    expect(scoring).to.deep.equal(
      new ExportCertificationChallengeCapacitiesJob({
        certificationCourseId,
        scoredAt: new Date('2026-12-22T10:00:00Z'),
        capacities,
      }),
    );
  });

  it('should add the certificationId as correlation info', async function () {
    // given
    let correlationMetadata: unknown;
    sinon.stub(usecases, 'exportCertificationChallengeCapacities').callsFake(() => {
      correlationMetadata = getInContext(CORRELATION_METADATA, null);
      return Promise.resolve();
    });

    // when
    await executeInContext({}, () => new ExportCertificationChallengeCapacitiesJobController().handle({ data }));

    // then
    expect(correlationMetadata).to.deep.equal({ certificationId: certificationCourseId });
  });
});
