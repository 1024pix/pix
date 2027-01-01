import Component from '@glimmer/component';
import Card from 'pix-admin/components/card';

/**
 * Lays out cards in a grid. Use CardsLayoutItem for each card.
 *
 * @param {1|2} [columnCount=1] number of columns in the grid (always 1 on mobile).
 */
export class CardsLayout extends Component {
  get classNames() {
    const classNames = ['cards-layout'];
    if (this.args.columnCount === 2) {
      classNames.push('cards-layout--two-columns');
    }
    return classNames.join(' ');
  }

  <template>
    <div class={{this.classNames}} ...attributes>
      {{yield}}
    </div>
  </template>
}

/**
 * Card with a title. Default block is the content of the card: use CardGrid or CardDescriptionList
 * to lay it out, or any other markup.
 *
 * @param {string} title
 * @param {boolean} [isFull=false] takes the full width of the layout
 */
export class CardsLayoutItem extends Component {
  get classNames() {
    const classNames = ['cards-layout-item'];
    if (this.args.isFull) {
      classNames.push('cards-layout-item--full');
    }
    return classNames.join(' ');
  }

  <template>
    <Card class={{this.classNames}} @title={{@title}} ...attributes>
      {{yield}}
    </Card>
  </template>
}
