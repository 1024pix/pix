import { render } from '@1024pix/ember-testing-library';
import ModulixAppLayout from 'mon-pix/components/global/modulix-app-layout';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Global | Module App Layout', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('footer', function () {
    test('it should display the footer when asked to', async function (assert) {
      // given & when
      const screen = await render(<template><ModulixAppLayout @displayFooter={{true}} /></template>);

      // then
      assert.dom(screen.getByRole('navigation', { name: t('navigation.footer.label') })).exists();
      assert.dom(screen.getByRole('link', { name: t('common.skip-links.skip-to-footer') })).exists();
    });

    test('it should hide the footer by default', async function (assert) {
      // given & when
      const screen = await render(<template><ModulixAppLayout /></template>);

      // then
      assert.dom('.pix-app-layout').hasClass('pix-app-layout--without-footer');
      assert.dom(screen.queryByRole('link', { name: t('common.skip-links.skip-to-footer') })).doesNotExist();
    });
  });

  module('navigation', function (hooks) {
    let store;
    let routerService;

    hooks.beforeEach(function () {
      store = this.owner.lookup('service:store');
      routerService = this.owner.lookup('service:router');
    });
    module('When route is ‘passage‘', function () {
      module('When module has multiple sections', function () {
        test('it should display a navbar', async function (assert) {
          // given
          const currentRoute = {
            name: 'module.passage',
            params: {},
            parent: {
              name: 'module',
              params: {
                slug: 'mon-slug',
              },
            },
          };
          sinon.stub(routerService, 'currentRoute').value(currentRoute);

          const section = store.createRecord('section', { type: 'question-yourself', grains: [] });
          const anotherSection = store.createRecord('section', { type: 'explore-to-understand', grains: [] });

          store.createRecord('module', {
            slug: 'mon-slug',
            sections: [section, anotherSection],
          });

          // when
          const screen = await render(<template><ModulixAppLayout @isModulixPassage={{true}} /></template>);

          // then
          assert.dom(screen.getByRole('navigation')).exists();
        });
      });

      module('When module has one section', function () {
        test('it should not display a navbar', async function (assert) {
          // given
          const currentRoute = {
            name: 'module.passage',
            params: {},
            parent: {
              name: 'module',
              params: {
                slug: 'mon-slug',
              },
            },
          };
          sinon.stub(routerService, 'currentRoute').value(currentRoute);

          const section = store.createRecord('section', { type: 'blank', grains: [] });

          store.createRecord('module', {
            slug: 'mon-slug',
            sections: [section],
          });

          // when
          const screen = await render(<template><ModulixAppLayout @isModulixPassage={{true}} /></template>);

          // then
          assert.dom(screen.queryByRole('navigation')).doesNotExist();
        });
      });
    });

    module('When route is not ‘passage‘', function () {
      test('should not display modulix navbar', async function (assert) {
        // given
        const currentRoute = {
          name: 'module.details',
          params: {},
          parent: {
            name: 'module',
            params: {
              slug: 'mon-slug',
            },
          },
        };
        sinon.stub(routerService, 'currentRoute').value(currentRoute);

        const section = store.createRecord('section', { type: 'question-yourself', grains: [] });
        const anotherSection = store.createRecord('section', { type: 'explore-to-understand', grains: [] });

        store.createRecord('module', {
          slug: 'mon-slug',
          sections: [section, anotherSection],
        });

        // when
        const screen = await render(<template><ModulixAppLayout @isModulixPassage={{false}} /></template>);

        // then
        assert.dom(screen.queryByRole('navigation')).doesNotExist();
      });
    });
  });
});
