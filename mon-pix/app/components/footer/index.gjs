import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';

import FooterLinks from './footer-links';

export default class Footer extends Component {
  @service currentDomain;

  get currentYear() {
    const date = new Date();
    return date.getFullYear().toString();
  }

  <template>
    <div class="footer">
      <div class="footer__logos">
        <img src="/images/pix-logo.svg" class="footer__logos--pix-logo" alt={{t "common.pix"}} />
        <div class="copyrights">
          <span>{{t "navigation.copyrights"}} {{this.currentYear}} {{t "navigation.pix"}}</span>
        </div>
      </div>
      <FooterLinks @textAlign="right" />
    </div>
  </template>
}
