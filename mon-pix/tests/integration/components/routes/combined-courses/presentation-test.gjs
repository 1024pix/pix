import { render } from '@1024pix/ember-testing-library';
import { click } from '@ember/test-helpers';
import CombinedCoursesPresentation from 'mon-pix/components/routes/combined-courses/presentation';
import { EVENT_NAMES } from 'mon-pix/constants/metrics-events';
import { CombinedCourseDurationTypes, CombinedCourseStatuses } from 'mon-pix/models/combined-course';
import { CombinedCourseItemTypes } from 'mon-pix/models/combined-course-item';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import { stubCurrentUserService } from '../../../../helpers/service-stubs';
import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering.js';

module('Integration | Component | Combined Courses | Presentation', function (hooks) {
  setupIntlRenderingTest(hooks);
  let combinedCourseItems, store;
  hooks.beforeEach(function () {
    store = this.owner.lookup('service:store');
    stubCurrentUserService(this.owner, { firstName: 'Toto' });

    combinedCourseItems = store.createRecord('combined-course-item', {
      id: 0,
      type: CombinedCourseItemTypes.CAMPAIGN,
      title: 'Ma campagne',
    });
  });

  module('in all cases', function () {
    test('should display Combinix title', async function (assert) {
      // given
      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: 'NOT_STARTED',
        code: 'COMBINIX9',
        name: 'Combinix',
        items: [combinedCourseItems],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(screen.getByRole('heading', { name: 'Combinix' }));
    });

    test('should display description on course if they exist', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.NOT_STARTED,
        code: 'COMBINIX9',
        description: 'Le but de ma quête : [plus de détails](http://pix.fr)',
        items: [combinedCourseItems],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );
      assert.ok(screen.getByText('Le but de ma quête', { exact: false }));
      const expectedLink = screen.getByRole('link', { name: 'plus de détails' });
      assert.ok(expectedLink.hasAttribute('href', 'http://pix.fr'));
    });

    test('should display exit button', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      this.owner.lookup('service:router');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: 'NOT_STARTED',
        code: 'COMBINIX9',
        name: 'Combinix',
        items: [combinedCourseItems],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      const link = screen.getByRole('link', { name: t('common.actions.quit') });
      assert.dom(link).hasAttribute('href', '/');
    });

    test('should display resume button with next item link', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const router = this.owner.lookup('service:router');

      sinon.stub(router, 'transitionTo');

      const campaignCombinedCourseItem = store.createRecord('combined-course-item', {
        id: 1,
        title: 'ma campagne',
        reference: 'ABCDIAG1',
        type: 'CAMPAIGN',
        isCompleted: true,
      });

      const moduleCombinedCourseItem = store.createRecord('combined-course-item', {
        id: 2,
        title: 'mon module',
        reference: 'mon-module',
        shortId: 'abc123',
        type: 'module',
        redirection: 'une+url+chiffree',
        isCompleted: false,
      });

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.STARTED,
        code: 'COMBINIX9',
      });

      combinedCourse.items.push(campaignCombinedCourseItem, moduleCombinedCourseItem);

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      await click(screen.getByRole('button', { name: t('pages.combined-courses.content.resume-button') }));
      assert.ok(
        router.transitionTo.calledWith('module', 'abc123', 'mon-module', {
          queryParams: { redirection: 'une+url+chiffree' },
        }),
      );
    });
  });

  module('when there is a formation item', function () {
    test('should display formation item', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const combinedCourseItem = store.createRecord('combined-course-item', {
        id: 'formation_1_2',
        reference: 2,
        type: 'formation',
        isLocked: true,
      });

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.NOT_STARTED,
        code: 'COMBINIX9',
      });

      combinedCourse.items.push(combinedCourseItem);

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(screen.getByText(t('pages.combined-courses.items.formation.title')));
      assert.ok(screen.getByText(t('pages.combined-courses.items.formation.description')));
    });
  });

  module('when participation has not been started yet', function () {
    test('should display start button', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.NOT_STARTED,
        code: 'COMBINIX9',
        items: [combinedCourseItems],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(screen.getByRole('button', { name: t('pages.combined-courses.content.start-button') }));
    });

    test('when clicking start button, should create quest participation', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const router = this.owner.lookup('service:router');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.NOT_STARTED,
        code: 'COMBINIX9',
      });
      const combinedCourseItem = store.createRecord('combined-course-item', {
        id: 1,
        reference: 'CAMPAIGN1',
        title: 'my campaign',
        type: 'campaign',
      });
      combinedCourse.items.push(combinedCourseItem);

      sinon.stub(combinedCourse, 'reload').callsFake(() => {
        combinedCourse.status = 'STARTED';
      });

      sinon.stub(store, 'adapterFor');
      sinon.stub(router, 'transitionTo');

      store.adapterFor.withArgs('combined-course').returns({ start: sinon.stub().withArgs('COMBINIX9').resolves() });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );
      await click(screen.getByRole('button', { name: t('pages.combined-courses.content.start-button') }));

      // then
      assert.ok(router.transitionTo.calledWith('campaigns', 'CAMPAIGN1'));
    });

    test('should display diagnostic campaign with link', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const combinedCourseItem = store.createRecord('combined-course-item', {
        id: 1,
        title: 'ma campagne',
        reference: 'ABCDIAG1',
        type: 'campaign',
        isCompleted: false,
        isLocked: false,
      });

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.NOT_STARTED,
        code: 'COMBINIX9',
      });

      combinedCourse.items.push(combinedCourseItem);

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(screen.getByText('ma campagne'));
      assert.ok(screen.getByRole('button', { name: /ma campagne/ }));
    });

    test('should display modules with no link', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const combinedCourseItem = store.createRecord('combined-course-item', {
        id: 1,
        title: 'mon module',
        reference: 'mon-module',
        type: 'MODULE',
        isLocked: true,
      });

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.NOT_STARTED,
        code: 'COMBINIX9',
      });

      combinedCourse.items.push(combinedCourseItem);

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(screen.getByText('mon module'));
      assert.notOk(await screen.queryByRole('link', { name: /mon module/ }));
    });
  });

  module('when participation is started', function () {
    test('should display completed status for finished items', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const combinedCourseItem = store.createRecord('combined-course-item', {
        id: 1,
        title: 'mon module',
        reference: 'mon-module',
        type: 'MODULE',
        isCompleted: true,
      });

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.STARTED,
        code: 'COMBINIX9',
      });

      combinedCourse.items.push(combinedCourseItem);

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(screen.getByText(t('pages.combined-courses.items.completed')));
    });
  });

  module('when participation is completed', function () {
    test('should display that combined course is finished', async function (assert) {
      // given
      const completedCombinedCourseItem = store.createRecord('combined-course-item', {
        id: 2,
        type: CombinedCourseItemTypes.CAMPAIGN,
        title: 'Ma campagne',
        isCompleted: true,
      });

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.COMPLETED,
        code: 'COMBINIX9',
        items: [completedCombinedCourseItem],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(
        screen.getByRole('heading', { name: t('pages.combined-courses.completed.title', { firstName: 'Toto' }) }),
      );
    });

    test('should display survey cta if available', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const featureToggles = this.owner.lookup('service:featureToggles');
      sinon.stub(featureToggles, 'featureToggles').value({ isSurveyEnabledForCombinedCourses: true });
      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.COMPLETED,
        code: 'COMBINIX9',
        organizationId: 123,
        surveyUrl: 'combinix.survey.link',
        items: [combinedCourseItems],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      const link = screen.getByRole('link', { name: t('pages.combined-courses.completed.survey-button') });
      assert.dom(link).hasAttribute('href', 'combinix.survey.link');
      assert.dom(link).hasAttribute('target', '_blank');
      assert.dom(link).hasAttribute('rel', 'noopener noreferrer');
    });

    test('should not display survey cta if no link for combined course', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const featureToggles = this.owner.lookup('service:featureToggles');
      sinon.stub(featureToggles, 'featureToggles').value({ isSurveyEnabledForCombinedCourses: true });
      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.COMPLETED,
        code: 'COMBINIX9',
        organizationId: 123,
        items: [combinedCourseItems],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.notOk(await screen.queryByRole('link', { name: t('pages.combined-courses.completed.survey-button') }));
    });

    test('should not display survey cta if feature toggle is disabled', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const featureToggles = this.owner.lookup('service:featureToggles');
      sinon.stub(featureToggles, 'featureToggles').value({ isSurveyEnabledForCombinedCourses: false });
      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.COMPLETED,
        code: 'COMBINIX9',
        organizationId: 123,
        surveyUrl: 'combinix.survey.link',
        items: [combinedCourseItems],
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.notOk(await screen.queryByRole('link', { name: t('pages.combined-courses.completed.survey-button') }));
    });
  });

  module('when items are of different types', function () {
    test('should display steps', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.STARTED,
        code: 'COMBINIX9',
      });

      const campaignCombinedCourseItem = store.createRecord('combined-course-item', {
        id: 1,
        title: 'ma campagne',
        reference: 'ABCDIAG1',
        type: 'CAMPAIGN',
        isCompleted: true,
      });

      const moduleCombinedCourseItem = store.createRecord('combined-course-item', {
        id: 2,
        title: 'mon module',
        reference: 'mon-module',
        type: 'MODULE',
        redirection: 'une+url+chiffree',
        isCompleted: false,
      });

      combinedCourse.items.push(campaignCombinedCourseItem, moduleCombinedCourseItem);

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );
      // then
      assert.ok(screen.getByRole('heading', { name: t('pages.combined-courses.content.step', { stepNumber: 1 }) }));
      assert.ok(screen.getByRole('heading', { name: t('pages.combined-courses.content.step', { stepNumber: 2 }) }));
    });
  });

  module('when items are of same types', function () {
    test('should not display steps', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.STARTED,
        code: 'COMBINIX9',
      });

      const campaignCombinedCourseItem = store.createRecord('combined-course-item', {
        id: 3,
        title: 'ma campagne',
        reference: 'ABCDIAG1',
        type: 'CAMPAIGN',
        isCompleted: true,
      });

      const campaignCombinedCourse2Item = store.createRecord('combined-course-item', {
        id: 4,
        title: 'ma campagne',
        reference: 'ABCDIAG1',
        type: 'CAMPAIGN',
        isCompleted: true,
      });

      combinedCourse.items.push(campaignCombinedCourseItem, campaignCombinedCourse2Item);

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.notOk(await screen.queryByRole('heading', { name: 'étape 1' }));
    });
  });

  module('when there is a reward attached to the combined course', function () {
    test('it should display the attestation component', async function (assert) {
      // given
      const reward = store.createRecord('combined-course-reward', {
        id: 1,
        type: 'attestations',
        status: 'OBTAINED',
        label: 'Sensibilisation au numérique',
        data: {},
      });
      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.COMPLETED,
        code: 'COMBINIX9',
        items: [combinedCourseItems],
      });
      combinedCourse.reward = reward;
      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );
      // then
      assert.ok(screen.getByText(reward.label, { exact: false }));
    });
  });

  module('duration', function () {
    test('should display duration', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.STARTED,
        code: 'COMBINIX9',
        durationSpan: CombinedCourseDurationTypes.SHORT,
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.ok(screen.getByText(t('pages.combined-courses.content.duration-options.short')));
      assert.ok(document.getElementsByClassName('combined-course-header__duration'));
    });

    test('should not display duration if combined course is completed', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.COMPLETED,
        code: 'COMBINIX9',
        durationSpan: CombinedCourseDurationTypes.SHORT,
      });

      // when
      const screen = await render(
        <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
      );

      // then
      assert.notOk(await screen.queryByText(t('pages.combined-courses.content.duration-options.short')));
      assert.notOk(document.getElementsByClassName('combined-course-header__duration')[0]);
    });

    test('should not display duration if combined course has no duration type', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');

      const combinedCourse = store.createRecord('combined-course', {
        id: 1,
        status: CombinedCourseStatuses.NOT_STARTED,
        code: 'COMBINIX9',
      });

      // when
      await render(<template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>);

      // then
      assert.notOk(document.getElementsByClassName('combined-course-header__duration')[0]);
    });
  });

  module('metrics', function (hooks) {
    let trackEventStub;

    hooks.beforeEach(function () {
      const pixMetrics = this.owner.lookup('service:pixMetrics');
      trackEventStub = sinon.stub(pixMetrics, 'trackEvent');
      const routing = this.owner.lookup('service:-routing');
      sinon.stub(routing, 'transitionTo');
    });

    module('when participation is completed', function (hooks) {
      hooks.beforeEach(function () {
        const featureToggles = this.owner.lookup('service:featureToggles');
        sinon.stub(featureToggles, 'featureToggles').value({ isSurveyEnabledForCombinedCourses: true });
      });

      function createCompletedCombinedCourse() {
        return store.createRecord('combined-course', {
          id: 1,
          status: CombinedCourseStatuses.COMPLETED,
          code: 'COMBINIX9',
          surveyUrl: 'combinix.survey.link',
          items: [combinedCourseItems],
        });
      }

      test('should track end screen display with combined course code', async function (assert) {
        // given
        const combinedCourse = createCompletedCombinedCourse();

        // when
        await render(<template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>);

        // then
        assert.ok(
          trackEventStub.calledOnceWithExactly(EVENT_NAMES.COMBINED_COURSE.END_DISPLAY, {
            combinedCourseCode: 'COMBINIX9',
          }),
        );
      });

      test('should track survey click with combined course code', async function (assert) {
        // given
        const combinedCourse = createCompletedCombinedCourse();
        const screen = await render(
          <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
        );
        const link = screen.getByRole('link', { name: t('pages.combined-courses.completed.survey-button') });
        link.addEventListener('click', (event) => event.preventDefault());

        // when
        await click(link);

        // then
        assert.ok(
          trackEventStub.calledWithExactly(EVENT_NAMES.COMBINED_COURSE.END_SURVEY_CLICK, {
            combinedCourseCode: 'COMBINIX9',
          }),
        );
      });

      test('should track quit click with combined course code', async function (assert) {
        // given
        const combinedCourse = createCompletedCombinedCourse();
        const screen = await render(
          <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
        );
        const link = screen.getByRole('link', { name: t('common.actions.quit') });

        // when
        await click(link);

        // then
        assert.ok(
          trackEventStub.calledWithExactly(EVENT_NAMES.COMBINED_COURSE.END_QUIT_CLICK, {
            combinedCourseCode: 'COMBINIX9',
          }),
        );
      });
    });

    module('when participation is not completed', function () {
      test('should not track anything on display nor on quit click', async function (assert) {
        // given
        const combinedCourse = store.createRecord('combined-course', {
          id: 1,
          status: CombinedCourseStatuses.STARTED,
          code: 'COMBINIX9',
          items: [combinedCourseItems],
        });
        const screen = await render(
          <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
        );
        const link = screen.getByRole('link', { name: t('common.actions.quit') });

        // when
        await click(link);

        // then
        assert.ok(trackEventStub.notCalled);
      });
    });
  });

  module('error handling when starting combined-course', function () {
    module('when error is NO_CREDIT_AVAILABLE', function () {
      test('should redirect to generic-error page when clicking start course button', async function (assert) {
        // given
        const store = this.owner.lookup('service:store');
        const router = this.owner.lookup('service:router');

        const combinedCourse = store.createRecord('combined-course', {
          id: 1,
          status: CombinedCourseStatuses.NOT_STARTED,
          code: 'COMBINIX9',
        });

        sinon.stub(store, 'adapterFor');
        sinon.stub(router, 'replaceWith');

        store.adapterFor.withArgs('combined-course').returns({
          start: sinon
            .stub()
            .withArgs('COMBINIX9')
            .throws({ errors: [{ code: 'NO_CREDIT_AVAILABLE' }] }),
        });

        // when
        const screen = await render(
          <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
        );
        await click(screen.getByRole('button', { name: t('pages.combined-courses.content.start-button') }));

        // then
        assert.ok(router.replaceWith.calledWith('combined-courses.generic-error'));
      });

      test('should redirect to generic-error page when clicking item', async function (assert) {
        // given
        const store = this.owner.lookup('service:store');
        const router = this.owner.lookup('service:router');

        const combinedCourse = store.createRecord('combined-course', {
          id: 1,
          status: CombinedCourseStatuses.NOT_STARTED,
          code: 'COMBINIX9',
        });

        const campaignCombinedCourseItem = store.createRecord('combined-course-item', {
          id: 1,
          title: 'ma campagne',
          reference: 'ABCDIAG1',
          type: 'CAMPAIGN',
          isCompleted: false,
          isDiagnostic: true,
        });

        combinedCourse.items.push(campaignCombinedCourseItem);

        sinon.stub(store, 'adapterFor');
        sinon.stub(router, 'replaceWith');

        store.adapterFor.withArgs('combined-course').returns({
          start: sinon
            .stub()
            .withArgs('COMBINIX9')
            .throws({ errors: [{ code: 'NO_CREDIT_AVAILABLE' }] }),
        });

        // when
        const screen = await render(
          <template><CombinedCoursesPresentation @combinedCourse={{combinedCourse}} /></template>,
        );
        await click(screen.getByTestId('selectable-item-button'));

        // then
        assert.ok(router.replaceWith.calledWith('combined-courses.generic-error'));
      });
    });
  });
});
