import Component from '@glimmer/component';

export class CardContent extends Component {
  get classNames() {
    const classNames = ['card-content'];
    if (this.args.columCount === 2) {
      classNames.push('card-content--column-2');
    } else {
      classNames.push('card-content--column-1');
    }
    return classNames.join(' ');
  }
  <template>
    <dl class={{this.classNames}}>{{yield}}</dl>
  </template>
}

export class CardContentItem extends Component {
  get classNames() {
    const classNames = ['card-content__item'];
    if (this.args.isFull) {
      classNames.push('card-content__item--full');
    }
    return classNames.join(' ');
  }
  <template>
    <div class={{this.classNames}}>{{yield}}</div>
  </template>
}
