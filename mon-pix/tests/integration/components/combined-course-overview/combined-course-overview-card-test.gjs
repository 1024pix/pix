import { render } from '@1024pix/ember-testing-library';
import CombinedCourseOverviewCard from 'mon-pix/components/dashboard/combined-course-overview-card';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';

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

    assert.ok(screen.getByText('status', { exact: false }));
    assert.ok(screen.getByRole('heading', { name: 'title' }));
    assert.dom('img').hasAttribute('src', 'icon');
    assert.ok(document.getElementsByClassName('combined-course-overview-card__duration'));
    assert.ok(screen.getByRole('button', { name: t('pages.dashboard.explore-ia-dashboard.start') }));
  });
  test('it should not display duration span when it does not exist for the card', async function (assert) {
    const combinedCourseOverview = {
      index: -1,
      status: 'status',
      title: 'title',
      icon: 'icon',
      code: 'code',
    };
    await render(<template><CombinedCourseOverviewCard @card={{combinedCourseOverview}} /></template>);

    assert.notOk(document.getElementsByClassName('combined-course-overview-card__duration'));
  });
});
