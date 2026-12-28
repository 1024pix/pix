import { render, within } from '@1024pix/ember-testing-library';
import {
  CardDescriptionList,
  CardDescriptionListItem,
} from 'pix-admin/components/ui/cards-layout/card-description-list';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering';

module('Integration | Component | ui/cards-layout/card-description-list', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('CardDescriptionList', function () {
    test('it renders labels and values in a description list', async function (assert) {
      // when
      const screen = await render(
        <template>
          <CardDescriptionList>
            <CardDescriptionListItem>
              <:label>Type</:label>
              <:value>SCO</:value>
            </CardDescriptionListItem>
          </CardDescriptionList>
        </template>,
      );

      // then
      const label = screen.getByRole('term');
      assert.dom(within(label).getByText('Type')).exists();

      const value = screen.getByRole('definition');
      assert.dom(within(value).getByText('SCO')).exists();

      assert.dom(label.closest('dl')).exists();
    });

    module('@columnCount', function () {
      test('it does not apply two-columns class by default', async function (assert) {
        // when
        const screen = await render(<template><CardDescriptionList data-testid="list" /></template>);

        // then
        assert.dom(screen.getByTestId('list')).hasClass('card-description-list');
        assert.dom(screen.getByTestId('list')).doesNotHaveClass('card-description-list--two-columns');
      });

      test('it applies two-columns class when columnCount is 2', async function (assert) {
        // when
        const screen = await render(<template><CardDescriptionList @columnCount={{2}} data-testid="list" /></template>);

        // then
        assert.dom(screen.getByTestId('list')).hasClass('card-description-list--two-columns');
      });
    });
  });

  module('CardDescriptionListItem', function () {
    test('it changes the position of the items when @isFull or @forceStart attributes are provided', async function (assert) {
      // when
      const screen = await render(
        <template>
          <CardDescriptionList>
            <CardDescriptionListItem data-testid="default">
              <:label>Type</:label>
              <:value>SCO</:value>
            </CardDescriptionListItem>
            <CardDescriptionListItem @isFull={{true}} data-testid="full">
              <:label>Pays</:label>
              <:value>France</:value>
            </CardDescriptionListItem>
            <CardDescriptionListItem @forceStart={{true}} data-testid="start">
              <:label>Code</:label>
              <:value>ABC123</:value>
            </CardDescriptionListItem>
          </CardDescriptionList>
        </template>,
      );

      // then
      assert.dom(screen.getByTestId('default')).doesNotHaveClass('card-description-list__item--full');
      assert.dom(screen.getByTestId('default')).doesNotHaveClass('card-description-list__item--start');
      assert.dom(screen.getByTestId('full')).hasClass('card-description-list__item--full');
      assert.dom(screen.getByTestId('start')).hasClass('card-description-list__item--start');
    });
  });
});
