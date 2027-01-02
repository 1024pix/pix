import { render } from '@1024pix/ember-testing-library';
import LevelupNotif from 'mon-pix/components/levelup-notif';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../helpers/setup-intl-rendering';

module('Integration | Component | levelup-notif', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('renders', async function (assert) {
    //when
    await render(<template><LevelupNotif /></template>);

    //then
    assert.dom('.levelup__competence').exists();
  });

  test('displays the new reached level and associated competence name', async function (assert) {
    // given
    await render(<template><LevelupNotif /></template>);

    const newLevel = 2;
    const model = {
      title: "Mener une recherche et une veille d'information",
    };

    // when
    await render(<template><LevelupNotif @level={{newLevel}} @competenceName={{model.title}} /></template>);

    // then
    assert.dom('.levelup-competence__level').hasText(t('pages.levelup-notif.obtained-level', { level: newLevel }));
    assert.dom('.levelup-competence__name').hasText("Mener une recherche et une veille d'information");
  });
});
