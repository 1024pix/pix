import { render } from '@1024pix/ember-testing-library';
import { CardGrid, CardGridItem } from 'pix-admin/components/ui/cards-layout/card-grid';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering';

module('Integration | Component | ui/cards-layout/card-grid', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('CardGrid', function () {
    module('@columnCount', function () {
      test('it does not apply two-columns class by default', async function (assert) {
        // when
        const screen = await render(
          <template>
            <CardGrid><p>Contenu</p></CardGrid>
          </template>,
        );

        // then
        assert.dom(screen.getByText('Contenu').parentElement).hasClass('card-grid');
        assert.dom(screen.getByText('Contenu').parentElement).doesNotHaveClass('card-grid--two-columns');
      });

      test('it applies two-columns class when columnCount is 2', async function (assert) {
        // when
        const screen = await render(
          <template>
            <CardGrid @columnCount={{2}}><p>Contenu</p></CardGrid>
          </template>,
        );

        // then
        assert.dom(screen.getByText('Contenu').parentElement).hasClass('card-grid--two-columns');
      });
    });

    test('it applies with-separator class when @withSeparators attribute is provided', async function (assert) {
      // when
      const screen = await render(
        <template>
          <CardGrid @withSeparators={{true}} data-testId="grid">
            <CardGridItem />
            <CardGridItem />
          </CardGrid>
        </template>,
      );

      // then
      assert.dom(screen.getByTestId('grid')).hasClass('card-grid--with-separators');
    });
  });

  module('CardGridItem', function () {
    test('it changes the position of the items when @isFull or @forceStart attributes are provided', async function (assert) {
      // when
      const screen = await render(
        <template>
          <CardGridItem data-testid="default" />
          <CardGridItem @isFull={{true}} data-testid="full" />
          <CardGridItem @forceStart={{true}} data-testid="start" />
        </template>,
      );

      // then
      assert.dom(screen.getByTestId('default')).doesNotHaveClass('card-grid__item--full');
      assert.dom(screen.getByTestId('default')).doesNotHaveClass('card-grid__item--start');
      assert.dom(screen.getByTestId('full')).hasClass('card-grid__item--full');
      assert.dom(screen.getByTestId('start')).hasClass('card-grid__item--start');
    });
  });
});
