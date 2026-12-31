import { expect } from 'chai';
import sinon from 'sinon';

import { usecases } from '../../../../../../src/certification/session-management/domain/usecases/index.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session Management | Integration | Domain | UseCase | unpublish-session', function () {
  it('leaves the session published when the certification results cannot be deleted', async function () {
    // given
    const publishedAt = new Date('2020-01-01');
    const sessionId = databaseBuilder.factory.buildSession({ publishedAt }).id;
    databaseBuilder.factory.buildFinalizedSession({ sessionId, publishedAt });
    databaseBuilder.factory.buildCertificationCourse({ sessionId, isPublished: true });
    await databaseBuilder.commit();
    const deletionError = new Error('Certification results could not be deleted');
    const certificationResultAdapter = { deleteCertificationResults: sinon.stub().rejects(deletionError) };

    // when
    const error = await catchErr(usecases.unpublishSession)({ sessionId, certificationResultAdapter });

    // then
    expect(error).to.equal(deletionError);
    expect(await knex('sessions').where({ id: sessionId }).pluck('publishedAt')).to.deep.equal([publishedAt]);
    expect(await knex('finalized-sessions').where({ sessionId }).pluck('publishedAt')).to.deep.equal([publishedAt]);
    expect(await knex('certification-courses').where({ sessionId }).pluck('isPublished')).to.deep.equal([true]);
  });
});
