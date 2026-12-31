import { render } from '@1024pix/ember-testing-library';
import FocusedCertificationChallengeInstructions from 'mon-pix/components/focused-certification-challenge-instructions';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../helpers/setup-intl-rendering';

module('Integration | Component | focused-certification-challenge-instructions', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('should focus the title', async function (assert) {
    // when
    const screen = await render(<template><FocusedCertificationChallengeInstructions /></template>);

    // then
    const name = t('pages.focused-certification-challenge-instructions.title');
    assert.dom(screen.getByRole('heading', { level: 1, name })).isFocused();
  });
});
