import { PixCard } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';

export default class CombinedCourseOverviewCard extends Component {
  @service intl;
  @service locale;
  @service media;

  <template>
    <PixCard @image={{@card.icon}} @title={{@card.title}}><:description><span>{{@card.status}}</span>
        {{@card.durationSpan}}
        {{@card.code}}</:description></PixCard>
  </template>
}
