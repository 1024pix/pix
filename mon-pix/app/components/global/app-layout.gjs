import { PixAppLayout } from '@1024pix/nebulix-ember';
import { hash } from '@ember/helper';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import not from 'ember-truth-helpers/helpers/not';

import CommunicationBanner from '../communication-banner';
import DataProtectionPolicyInformationBanner from '../data-protection-policy-information-banner';
import Footer from '../footer';
import InformationBanners from '../information-banners';
import AppMainHeader from './app-main-header';
import AppNavigation from './app-navigation';

export default class AppLayout extends Component {
  @service session;
  @service currentUser;
  @service media;

  get displayAppMainHeader() {
    return this.args.displayFullLayout && this.session.isAuthenticated && this.currentUser.user && !this.media.isMobile;
  }

  <template>
    <PixAppLayout
      @texts={{hash
        skipToContent=(t "common.skip-links.skip-to-content")
        skipToFooter=(t "common.skip-links.skip-to-footer")
      }}
      @hideNavBar={{not @displayFullLayout}}
      @hideFooter={{not @displayFullLayout}}
      @isFullWidth={{@isFullWidth}}
    >
      <:banner>
        <DataProtectionPolicyInformationBanner />
        <CommunicationBanner />
        <InformationBanners @banners={{@banners}} />
      </:banner>
      <:navigation>
        {{#if @displayFullLayout}}
          <AppNavigation />
        {{/if}}
      </:navigation>
      <:main>
        {{#if this.displayAppMainHeader}}
          <AppMainHeader />
        {{/if}}
        {{yield}}
      </:main>
      <:footer>
        {{#if @displayFullLayout}}
          <Footer />
        {{/if}}
      </:footer>
    </PixAppLayout>
  </template>
}
