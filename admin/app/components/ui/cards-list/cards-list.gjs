import Component from '@glimmer/component';

export const CardsList = <template>
  <div class="cards-list-container" ...attributes>
    {{yield}}
  </div>
</template>;

export class CardsListItem extends Component {
  get classNames() {
    const classNames = ['cards-list-item'];
    if (this.args.isFull) {
      classNames.push('cards-list-item--full');
    }

    if (this.args.forceStart) {
      classNames.push('cards-list-item--start');
    }
    return classNames.join(' ');
  }
  <template>
    <div class={{this.classNames}}>
      <h2 class="cards-list-item__title">{{@title}}</h2>
      {{yield}}
    </div>
  </template>
}
