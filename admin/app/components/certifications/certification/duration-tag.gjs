import { PixTag } from '@1024pix/nebulix-ember';
import Component from '@glimmer/component';

import formatDuration from '../../../helpers/format-duration';

const TWENTY_FOUR_HOURS_IN_MS = 24 * 60 * 60 * 1000;

export default class DurationTag extends Component {
  get color() {
    return this.args.hasExceededTimeLimit ? 'error' : 'success';
  }

  get label() {
    return this.args.duration < TWENTY_FOUR_HOURS_IN_MS ? formatDuration(this.args.duration, 'HHhmm') : '> 24h';
  }

  <template>
    <PixTag @color={{this.color}}>{{this.label}}</PixTag>
  </template>
}
