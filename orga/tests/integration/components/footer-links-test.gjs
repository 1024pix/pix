import { render } from '@1024pix/ember-testing-library';
import { click } from '@ember/test-helpers';
import FooterLinks from 'pix-orga/components/footer-links';
import { EVENT_NAME } from 'pix-orga/constants/metrics-event-name';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../helpers/setup-intl-rendering';

module('Integration | Component | Authentication-layout | footer-links', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it displays a navigation with a list of links', async function (assert) {
    // when
    const screen = await render(<template><FooterLinks /></template>);

    // then
    assert.ok(screen.getByRole('link', { name: t('navigation.footer.legal-notice') }));
    assert.ok(screen.getByRole('link', { name: t('navigation.footer.a11y') }));
    assert.ok(screen.getByRole('link', { name: t('navigation.footer.server-status') }));
    assert.ok(screen.getByRole('link', { name: t('navigation.footer.help-center') }));
  });

  test('it tracks an event when clicking on the help center link', async function (assert) {
    // given
    const pixMetrics = this.owner.lookup('service:pix-metrics');
    sinon.stub(pixMetrics, 'trackEvent');
    const screen = await render(<template><FooterLinks /></template>);
    const link = screen.getByRole('link', { name: t('navigation.footer.help-center') });
    link.addEventListener('click', (event) => event.preventDefault());

    // when
    await click(link);

    // then
    sinon.assert.calledOnceWithExactly(pixMetrics.trackEvent, EVENT_NAME.USER_GUIDE.HELP_CENTER);
    assert.ok(true);
  });
});
