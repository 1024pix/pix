import { expect } from 'chai';

import { OrganizationLearnersDeletedEvent } from '../../../../../src/shared/domain/events/OrganizationLearnersDeletedEvent.ts';

describe('Shared | Unit | Domain | Events | OrganizationLearnersDeletedEvent', function () {
  it('is named after the deletion of organization learners', function () {
    // when
    const event = new OrganizationLearnersDeletedEvent({ organizationLearnerIds: [12, 34] });

    // then
    expect(OrganizationLearnersDeletedEvent.eventName).to.equal('organization-learners.deleted');
    expect(event.eventName).to.equal(OrganizationLearnersDeletedEvent.eventName);
  });

  it('carries the ids of the deleted organization learners', function () {
    // when
    const event = new OrganizationLearnersDeletedEvent({ organizationLearnerIds: [12, 34] });

    // then
    expect(event.payload).to.deep.equal({ organizationLearnerIds: [12, 34] });
  });
});
