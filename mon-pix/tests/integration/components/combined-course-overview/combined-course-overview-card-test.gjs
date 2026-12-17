import { render } from '@1024pix/ember-testing-library';
import { click } from '@ember/test-helpers';
import CombinedCourseOverviewCard from 'mon-pix/components/dashboard/combined-course-overview-card';
import { CombinedCourseStatuses } from 'mon-pix/models/combined-course';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering.js';

module('Integration | Component | Combined Courses | Combined Course Overview Card', function (hooks) {
  setupIntlRenderingTest(hooks);
  test('it should display data when exists for the card', async function (assert) {
    const combinedCourseOverview = {
      index: -1,
      status: 'status',
      title: 'title',
      icon: 'icon',
      durationSpan: 'short',
      code: 'code',
    };
    const screen = await render(<template><CombinedCourseOverviewCard @card={{combinedCourseOverview}} /></template>);

    assert.ok(screen.getByRole('heading', { name: 'title' }));
    assert.dom('img').hasAttribute('src', 'icon');
    assert.ok(screen.getByLabelText('Durée estimée', { exact: false }));
  });
  test('it should not display duration span when it does not exist for the card', async function (assert) {
    const combinedCourseOverview = {
      index: -1,
      status: 'status',
      title: 'title',
      icon: 'icon',
      code: 'code',
    };
    const screen = await render(<template><CombinedCourseOverviewCard @card={{combinedCourseOverview}} /></template>);

    assert.notOk(await screen.queryByLabelText('Durée estimée', { exact: false }));
  });

  module('statuses display', function () {
    [
      {
        status: CombinedCourseStatuses.NOT_STARTED,
        ctaText: 'pages.dashboard.explore-ia-dashboard.cta.start',
        statusText: 'pages.dashboard.explore-ia-dashboard.status.not-started',
      },
      {
        status: CombinedCourseStatuses.STARTED,
        ctaText: 'pages.dashboard.explore-ia-dashboard.cta.resume',
        statusText: 'pages.dashboard.explore-ia-dashboard.status.started',
      },
      {
        status: CombinedCourseStatuses.COMPLETED,
        ctaText: 'pages.dashboard.explore-ia-dashboard.cta.completed',
        statusText: 'pages.dashboard.explore-ia-dashboard.status.completed',
      },
    ].forEach(({ status, ctaText, statusText }) => {
      test(`when status is ${status}, it should display the correct ctaText & statusText, and when user clicks on card, redirect to the correct page`, async function (assert) {
        //given
        const combinedCourseOverview = {
          index: -1,
          status: status,
          title: 'title',
          icon: 'icon',
          durationSpan: 'short',
          code: 'code',
        };

        //when
        const screen = await render(
          <template><CombinedCourseOverviewCard @card={{combinedCourseOverview}} /></template>,
        );

        //then
        const ctaButton = screen.getByRole('button', { name: t(ctaText) });
        assert.ok(screen.getByText(t(statusText)));
        assert.ok(ctaButton);
      });
    });
  });

  test('it should redirect to entry-point route', async function (assert) {
    //given
    const router = this.owner.lookup('service:router');
    sinon.stub(router, 'transitionTo');

    const combinedCourseOverview = {
      code: 'code',
    };

    //when
    const screen = await render(<template><CombinedCourseOverviewCard @card={{combinedCourseOverview}} /></template>);

    //then
    await click(screen.getByRole('button'));
    assert.ok(router.transitionTo.calledWith('combined-courses.combined-course.entry-point', 'code'));
  });
});
