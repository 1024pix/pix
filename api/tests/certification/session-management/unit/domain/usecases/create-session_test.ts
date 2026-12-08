import { expect } from 'chai';
import sinon from 'sinon';

import { Session } from '../../../../../../src/certification/session-management/domain/models/Session.ts';
import { createSession } from '../../../../../../src/certification/session-management/domain/usecases/create-session.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | create-session', function () {
  it('should create a new session with generated codes and return its id', async function () {
    // given
    const sessionRepository = { create: sinon.stub().resolves(123) };
    const sessionCodeService = {
      generateSessionCode: sinon.stub().returns('BCDF23'),
      generateInvigilatorPassword: sinon.stub().returns('Y722GA'),
    };

    // when
    const sessionId = await createSession({
      command: {
        userId: 1,
        certificationCenterId: 456,
        address: '1 rue des lauriers',
        room: '2B',
        date: '2021-01-01',
        time: '14:00',
        examiner: 'Louise',
        description: 'coucou',
      },
      sessionRepository,
      sessionCodeService,
    });

    // then
    expect(sessionId).to.equal(123);
    expect(sessionRepository.create).to.have.been.calledOnceWithExactly({
      session: Session.create({
        certificationCenterId: 456,
        createdBy: 1,
        address: '1 rue des lauriers',
        room: '2B',
        date: '2021-01-01',
        time: '14:00',
        examiner: 'Louise',
        description: 'coucou',
        accessCode: 'BCDF23',
        invigilatorPassword: 'Y722GA',
      }),
    });
  });
});
