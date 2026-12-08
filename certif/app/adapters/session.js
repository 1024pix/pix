import { service } from '@ember/service';

import ApplicationAdapter from './application';

export default class SessionAdapter extends ApplicationAdapter {
  @service currentUser;

  urlForFindRecord(id) {
    return `${this.host}/${this.namespace}/sessions/${id}/for-certification-center`;
  }

  urlForUpdateRecord(id) {
    return `${this.host}/${this.namespace}/sessions/${id}/for-certification-center`;
  }

  urlForCreateRecord() {
    const certificationCenterId = this.currentUser.currentAllowedCertificationCenterAccess.id;
    return `${this.host}/${this.namespace}/certification-centers/${certificationCenterId}/sessions`;
  }

  updateRecord(store, type, snapshot) {
    if (snapshot.adapterOptions?.studentListToAdd?.length) {
      const url = `${this.host}/${this.namespace}/sessions/${snapshot.id}/enrol-students-to-session`;
      const organizationLearnerIds = snapshot.adapterOptions.studentListToAdd.map((student) => student.id);
      return this.ajax(url, 'PUT', {
        data: { data: { attributes: { 'organization-learner-ids': organizationLearnerIds } } },
      });
    }

    return super.updateRecord(...arguments);
  }
}
