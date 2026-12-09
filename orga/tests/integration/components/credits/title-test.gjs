import { render } from '@1024pix/ember-testing-library';
import Title from 'pix-orga/components/credits/title';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Credits::Title', function (hooks) {
  setupIntlRenderingTest(hooks);

  let clock;

  hooks.beforeEach(function () {
    clock = sinon.useFakeTimers({ now: new Date('2023-11-15') });
  });

  hooks.afterEach(function () {
    clock.restore();
  });

  test('it should display title and the date of today', async function (assert) {
    // given
    const today = new Date();
    const intlService = this.owner.lookup('service:intl');

    // when
    const screen = await render(<template><Title /></template>);

    // then
    assert.ok(screen.getByText(t('pages.credits.title')));
    assert.ok(screen.getByText(t('pages.credits.before-date'), { exact: false }));
    assert.ok(screen.getByText(intlService.formatDate(today, { format: 'LLL' }), { exact: false }));
  });
});
