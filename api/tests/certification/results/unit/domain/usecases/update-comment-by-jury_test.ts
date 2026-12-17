import sinon from 'sinon';

import { updateCommentByJury } from '../../../../../../src/certification/results/domain/usecases/update-comment-by-jury.ts';

describe('Certification | Results | Unit | Domain | UseCases | update-comment-by-jury', function () {
  it('updates the jury comment of the certification result of the certification course', async function () {
    // given
    const certificationCourseId = 123;
    const certificationResultRepository = {
      updateCommentByJuryByCertificationCourseId: sinon.stub().resolves(),
    };

    // when
    await updateCommentByJury({
      certificationCourseId,
      commentByJury: 'Nouveau commentaire',
      certificationResultRepository,
    });

    // then
    sinon.assert.calledOnceWithExactly(certificationResultRepository.updateCommentByJuryByCertificationCourseId, {
      certificationCourseId,
      commentByJury: 'Nouveau commentaire',
    });
  });
});
