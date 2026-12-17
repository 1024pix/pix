import { render } from '@1024pix/ember-testing-library';
import InformationForExploreIa from 'mon-pix/components/dashboard/information-for-explore-ia';
import { CombinedCourseStatuses } from 'mon-pix/models/combined-course';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Dashboard | Information For Explore IA test', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it should display expected data', async function (assert) {
    //given
    const courses = {
      focusedCardIndex: 1,
      cards: [
        { status: CombinedCourseStatuses.NOT_STARTED },
        { status: CombinedCourseStatuses.COMPLETED },
        { status: CombinedCourseStatuses.STARTED },
        { status: CombinedCourseStatuses.STARTED },
        { status: CombinedCourseStatuses.STARTED },
      ],
    };

    //when
    const screen = await render(<template><InformationForExploreIa @courses={{courses}} /></template>);

    //then
    assert.ok(screen.getByText(t('pages.dashboard.explore-ia-dashboard.banner.title'), { exact: true }));
    assert.ok(screen.getByText(t('pages.dashboard.explore-ia-dashboard.banner.description'), { exact: true }));
    assert.ok(screen.getByText('1/5', { exact: false }));
    assert.ok(screen.getByRole('button', { name: t('pages.dashboard.explore-ia-dashboard.banner.link-text') }));
  });
});
