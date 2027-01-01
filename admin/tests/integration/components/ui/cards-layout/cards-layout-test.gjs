import { render } from '@1024pix/ember-testing-library';
import { CardsLayout, CardsLayoutItem } from 'pix-admin/components/ui/cards-layout/cards-layout';
import { module, test } from 'qunit';

import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering';

module('Integration | Component | ui/cards-layout/cards-layout', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it renders cards with their title and content', async function (assert) {
    // when
    const screen = await render(
      <template>
        <CardsLayout>
          <CardsLayoutItem @title="Ma carte"><p>Mon contenu</p></CardsLayoutItem>
          <CardsLayoutItem @title="Mon autre carte"><p>Mon autre contenu</p></CardsLayoutItem>
        </CardsLayout>
      </template>,
    );

    // then
    assert.dom(screen.getByRole('heading', { name: 'Ma carte', level: 2 })).exists();
    assert.dom(screen.getByText('Mon contenu')).exists();
    assert.dom(screen.getByRole('heading', { name: 'Mon autre carte', level: 2 })).exists();
    assert.dom(screen.getByText('Mon autre contenu')).exists();
  });

  module('@columnCount', function () {
    test('it does not apply two-columns class by default', async function (assert) {
      // when
      const screen = await render(
        <template>
          <CardsLayout><p>Carte</p></CardsLayout>
        </template>,
      );

      // then
      assert.dom(screen.getByText('Carte').parentElement).hasClass('cards-layout');
      assert.dom(screen.getByText('Carte').parentElement).doesNotHaveClass('cards-layout--two-columns');
    });

    test('it applies two-columns class when columnCount is 2', async function (assert) {
      // when
      const screen = await render(
        <template>
          <CardsLayout @columnCount={{2}}><p>Carte</p></CardsLayout>
        </template>,
      );

      // then
      assert.dom(screen.getByText('Carte').parentElement).hasClass('cards-layout--two-columns');
    });
  });

  test('it applies full class when attribute @isFull is provided', async function (assert) {
    // when
    const screen = await render(
      <template>
        <CardsLayoutItem @title="Default" data-testid="default" />
        <CardsLayoutItem @title="Full" @isFull={{true}} data-testid="full" />
      </template>,
    );

    // then
    assert.dom(screen.getByTestId('default')).hasClass('cards-layout-item');
    assert.dom(screen.getByTestId('default')).doesNotHaveClass('cards-layout-item--full');
    assert.dom(screen.getByTestId('full')).hasClass('cards-layout-item--full');
  });
});
