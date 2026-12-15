import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class AuthenticatedCatalogueFilter extends Route {
  @service store;
  @service currentUser;
  @service router;

  #currentOrgaId = null;
  #previousType = null;

  queryParams = {
    courseId: { refreshModel: true },
  };

  beforeModel(transition) {
    if (!['all', 'blueprint', 'targetProfile'].includes(transition.to.params?.type)) {
      return this.router.replaceWith('authenticated.catalogue.list', 'all');
    }
  }

  async model({ type, courseId }) {
    this.handleCache();
    let courses = this.store.peekAll('course');
    let currentCourse;

    if (courses.length === 0) {
      courses = await this.store.findAll('course', {
        backgroundReload: false,
        adapterOptions: { organizationId: this.currentUser.organization.id },
      });
    }
    if (courseId) {
      const course = this.store.peekRecord('course', courseId);
      if (!course) {
        return { courses, type };
      }

      const courseModel =
        course.type === 'blueprint' ? 'combined-course-blueprint-overview' : 'target-profile-overview';
      currentCourse = await this.store.findRecord(courseModel, course.sourceId, {
        adapterOptions: { organizationId: this.currentUser.organization.id },
      });
    }

    const hasBlueprints = courses.some((course) => course.type === 'blueprint');

    return { courses, currentCourse, type, hasBlueprints };
  }

  afterModel({ hasBlueprints }, transition) {
    if (transition.to.params?.type === 'all') {
      if (!hasBlueprints) {
        return this.router.replaceWith('authenticated.catalogue.list', 'targetProfile');
      }
    }
  }

  handleCache() {
    const orgId = this.currentUser.organization.id;
    if (this.#currentOrgaId !== orgId) {
      this.store.unloadAll('course');
    }
    this.#currentOrgaId = orgId;
  }

  setupController(controller, model, transition) {
    super.setupController(controller, model, transition);
    if (this.#previousType !== null && this.#previousType !== model.type) {
      controller.search = '';
      controller.category = '';
      controller.areas = [];
      controller.competences = [];
    }
    this.#previousType = model.type;
  }

  resetController(controller, isExiting) {
    if (isExiting) {
      controller.set('courseId', null);
    }
  }
}
