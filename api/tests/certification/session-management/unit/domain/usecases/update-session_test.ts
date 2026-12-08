import { expect } from 'chai';
import sinon from 'sinon';

import { SessionAlreadyStartedError } from '../../../../../../src/certification/session-management/domain/errors.js';
import {
  type Session,
  type SessionProps,
} from '../../../../../../src/certification/session-management/domain/models/Session.ts';
import { updateSession } from '../../../../../../src/certification/session-management/domain/usecases/update-session.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: { buildSession: (data?: Partial<SessionProps>) => Session };
};

const command = {
  sessionId: 123,
  address: '2 avenue des roses',
  room: 'Salle 3C',
  date: '2027-03-04',
  time: '09:30',
  examiner: 'Paul',
  description: 'Une description',
};

describe('Certification | Session-management | Unit | Domain | UseCases | update-session', function () {
  it('should save the session with its updated information', async function () {
    // given
    const session = certificationDomainBuilder.sessionManagement.buildSession({
      id: 123,
      firstCertificationStartedAt: null,
    });
    const sessionRepository = { get: sinon.stub(), save: sinon.stub().resolves() };
    sessionRepository.get.withArgs({ id: 123 }).resolves(session);

    // when
    await updateSession({ command, sessionRepository });

    // then
    expect(sessionRepository.save).to.have.been.calledOnceWithExactly({
      session: certificationDomainBuilder.sessionManagement.buildSession({
        id: 123,
        firstCertificationStartedAt: null,
        address: '2 avenue des roses',
        room: 'Salle 3C',
        date: '2027-03-04',
        time: '09:30',
        examiner: 'Paul',
        description: 'Une description',
      }),
    });
  });

  it('should throw a NotFoundError when the session does not exist', async function () {
    // given
    const sessionRepository = { get: sinon.stub(), save: sinon.stub() };
    sessionRepository.get.withArgs({ id: 123 }).resolves(null);

    // when
    const error = await catchErr(updateSession)({ command, sessionRepository });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(sessionRepository.save).to.have.callCount(0);
  });

  it('should not save the session when it has already started', async function () {
    // given
    const session = certificationDomainBuilder.sessionManagement.buildSession({
      id: 123,
      firstCertificationStartedAt: new Date(),
    });
    const sessionRepository = { get: sinon.stub(), save: sinon.stub() };
    sessionRepository.get.withArgs({ id: 123 }).resolves(session);

    // when
    const error = await catchErr(updateSession)({ command, sessionRepository });

    // then
    expect(error).to.be.instanceOf(SessionAlreadyStartedError);
    expect(sessionRepository.save).to.have.callCount(0);
  });
});
