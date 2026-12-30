import Component from '@glimmer/component';

/**
 * Description list (<dl>) to display labels and values in a card, with a border between the rows.
 * Its children must be CardDescriptionListItem.
 *
 * @param {1|2} [columnCount=1] number of columns (always 1 on mobile). Must be a number: @columnCount={{2}}
 */
export class CardDescriptionList extends Component {
  get classNames() {
    const classNames = ['card-description-list'];
    if (this.args.columnCount === 2) {
      classNames.push('card-description-list--two-columns');
    }
    return classNames.join(' ');
  }

  <template>
    <dl class={{this.classNames}} ...attributes>
      {{yield}}
    </dl>
  </template>
}

/**
 * Label (<dt>) and value (<dd>) of a CardDescriptionList, given with the <:label> and <:value> named blocks.
 *
 * @param {boolean} [isFull=false] takes the full width of the list
 * @param {boolean} [forceStart=false] forces item to start on the first column, leaving the end of the previous row empty if needed
 */
export class CardDescriptionListItem extends Component {
  get classNames() {
    const classNames = ['card-description-list__item'];
    if (this.args.isFull) {
      classNames.push('card-description-list__item--full');
    }
    if (this.args.forceStart) {
      classNames.push('card-description-list__item--start');
    }
    return classNames.join(' ');
  }

  <template>
    <div class={{this.classNames}} ...attributes>
      <dt class="card-description-list__label">{{yield to="label"}}</dt>
      <dd class="card-description-list__value">{{yield to="value"}}</dd>
    </div>
  </template>
}
