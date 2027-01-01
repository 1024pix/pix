import Component from '@glimmer/component';

/**
 * Content for a Card component, in a grid layout.
 * Can be used with CardGridItem components as children when changing their position is needed. Otherwise any child works.
 *
 * @param {1|2} [columnCount=1] number of columns for the grid (always 1 on mobile).
 * @param {boolean} [withSeparators=false] adds border bottom separator for each child. Border of last child is hidden.
 */
export class CardGrid extends Component {
  get classNames() {
    const classNames = ['card-grid'];
    if (this.args.columnCount === 2) {
      classNames.push('card-grid--two-columns');
    }
    if (this.args.withSeparators) {
      classNames.push('card-grid--with-separators');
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
 * Optional wrapper component to adjust the position of an item in a CardGrid.
 *
 * @param {boolean} [isFull=false] takes the full width of the grid
 * @param {boolean} [forceStart=false] starts on the first column, leaving the end of the previous row empty if needed
 */
export class CardGridItem extends Component {
  get classNames() {
    const classNames = ['card-grid__item'];
    if (this.args.isFull) {
      classNames.push('card-grid__item--full');
    }
    if (this.args.forceStart) {
      classNames.push('card-grid__item--start');
    }
    return classNames.join(' ');
  }

  <template>
    <div class={{this.classNames}} ...attributes>
      {{yield}}
    </div>
  </template>
}
