import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class ListRoute extends Route {
  queryParams = {
    pageNumber: { refreshModel: true },
    pageSize: { refreshModel: true },
  };

  @service currentUser;
  @service store;

  async model(params) {
    const organization = this.currentUser.organization;
    const memberships = await this.store.query('membership', {
      filter: {
        organizationId: organization.id,
      },
      page: {
        number: params.pageNumber,
        size: params.pageSize,
      },
    });

    return {
      memberships,
      organization,
    };
  }

  resetController(controller, isExiting) {
    if (isExiting) {
      controller.pageNumber = 1;
      controller.pageSize = 10;
    }
  }
}
