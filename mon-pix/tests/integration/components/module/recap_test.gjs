import { render } from '@1024pix/ember-testing-library';
import ModuleRecap from 'mon-pix/components/module/instruction/recap';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Module | Recap', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('when module has beta status', function () {
    test('should display a banner at the top of the screen for module recap', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const details = {
        image: 'https://assets.pix.org/modules/bien-ecrire-son-adresse-mail-details.svg',
        description: '<p>Description</p>',
        duration: 12,
        level: 'novice',
        objectives: ['Objectif 1'],
      };
      const module = store.createRecord('module', { title: 'Module title', isBeta: true, details });

      // when
      const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

      // then
      assert.dom(screen.getByRole('alert')).exists();
      assert.dom(screen.getByText(t('pages.modulix.beta-banner'))).exists();
    });
  });

  module('when module does not have beta status', function () {
    test('should not display a banner at the top of the screen for module recap', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const details = {
        image: 'https://assets.pix.org/modules/bien-ecrire-son-adresse-mail-details.svg',
        description: '<p>Description</p>',
        duration: 12,
        level: 'novice',
        objectives: ['Objectif 1'],
      };
      const module = store.createRecord('module', { title: 'Module title', isBeta: false, details });

      // when
      const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

      // then
      assert.dom(screen.queryByText(t('pages.modulix.beta-banner'))).doesNotExist();
    });
  });

  test('should display the details of a given module', async function (assert) {
    // given
    const store = this.owner.lookup('service:store');
    const details = {
      image: 'https://assets.pix.org/modules/bien-ecrire-son-adresse-mail-details.svg',
      description: '<p>Description</p>',
      duration: 12,
      level: 'novice',
      objectives: ['Objectif 1'],
    };
    const module = store.createRecord('module', { title: 'Module title', details });

    // when
    const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

    // then
    assert.ok(screen.getByRole('heading', { level: 1, name: t('pages.modulix.recap.title') }));
    assert.ok(
      screen.getByText((content, element) => {
        return element.innerHTML.trim() === t('pages.modulix.recap.subtitle');
      }),
    );
    assert.ok(screen.getByRole('listitem').textContent.includes('Objectif 1'));
  });

  test('should display link to go to homepage', async function (assert) {
    // given
    const store = this.owner.lookup('service:store');
    const module = store.createRecord('module', { id: 'mon-slug', title: 'Module title', isBeta: true });
    // when
    const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

    // then
    assert.dom(screen.getByRole('link', { name: t('pages.modulix.recap.goToHomepage') })).exists();
  });

  module('when a combined course code is set', function () {
    module('Continue button', function () {
      test('should link to the combined course tunnel', async function (assert) {
        // given
        this.owner.setupRouter();
        const store = this.owner.lookup('service:store');
        const module = store.createRecord('module', {
          id: 'mon-slug',
          title: 'Module title',
          isBeta: true,
          combinedCourseCode: 'COMBINIX3',
        });

        // when
        const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

        // then
        const link = screen.getByRole('link', { name: t('pages.modulix.recap.goToHomepage') });
        assert.strictEqual(link.getAttribute('href'), '/parcours/COMBINIX3/checkpoint');
      });
    });

    module('Quit button', function () {
      test('should link to the combined course tunnel', async function (assert) {
        // given
        this.owner.setupRouter();
        const store = this.owner.lookup('service:store');
        const module = store.createRecord('module', {
          id: 'mon-slug',
          title: 'Module title',
          isBeta: true,
          combinedCourseCode: 'COMBINIX3',
        });

        // when
        const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

        // then
        const link = screen.getByRole('link', { name: t('pages.modulix.recap.backToModuleDetails') });
        assert.strictEqual(link.getAttribute('href'), '/parcours/COMBINIX3/checkpoint');
      });
    });
  });

  module('when no combined course code is set', function () {
    module('Continue button', function () {
      test('should link to the user dashboard', async function (assert) {
        // given
        this.owner.setupRouter();
        const store = this.owner.lookup('service:store');
        const module = store.createRecord('module', { id: 'mon-slug', title: 'Module title', isBeta: true });

        // when
        const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

        // then
        const link = screen.getByRole('link', { name: t('pages.modulix.recap.goToHomepage') });
        assert.strictEqual(link.getAttribute('href'), '/accueil');
      });
    });

    module('Quit button', function () {
      test('should link to the user dashboard', async function (assert) {
        // given
        this.owner.setupRouter();
        const store = this.owner.lookup('service:store');
        const module = store.createRecord('module', { id: 'mon-slug', title: 'Module title', isBeta: true });

        // when
        const screen = await render(<template><ModuleRecap @module={{module}} /></template>);

        // then
        const link = screen.getByRole('link', { name: t('pages.modulix.recap.backToModuleDetails') });
        assert.strictEqual(link.getAttribute('href'), '/accueil');
      });
    });
  });
});
