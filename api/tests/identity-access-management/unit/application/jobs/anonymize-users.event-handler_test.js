import { expect } from 'chai';

import { AnonymizeUsersEventHandler } from '../../../../../src/identity-access-management/application/jobs/anonymize-users.event-handler.js';

describe('Unit | Identity Access Management | Application | Jobs | AnonymizeUsersEventHandler', function () {
  it('never looses failed anonymization jobs', function () {
    // when
    const handler = new AnonymizeUsersEventHandler();

    // then
    expect(handler.isDeadLetterQueueEnabled).to.be.true;
  });
});
