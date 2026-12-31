import { PixAppLayout } from '@1024pix/nebulix-ember';
import { hash } from '@ember/helper';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import not from 'ember-truth-helpers/helpers/not';

import CommunicationBanner from '../communication-banner';
import Footer from '../footer';
import InformationBanners from '../information-banners';
import ModulixNavigation from '../module/layout/navigation';

export default class ModulixAppLayout extends Component {
  @service featureToggles;
  @service store;
  @service router;

  get currentModule() {
    const moduleSlug = this.router.currentRoute.parent.params.slug || this.router.currentRoute.attributes.module?.slug;
    const modules = this.store.peekAll('module');
    return modules.find((module) => module.slug === moduleSlug);
  }

  get isNewPattern() {
    return this.currentModule.isNewPattern;
  }

  get currentModuleSections() {
    return this.currentModule.sections;
  }

  get shouldDisplayNavigation() {
    return this.args.isModulixPassage && this.isNewPattern;
  }

  <template>
    <PixAppLayout
      @variant="modulix"
      @texts={{hash
        skipToContent=(t "common.skip-links.skip-to-content")
        skipToFooter=(t "common.skip-links.skip-to-footer")
      }}
      @hideNavBar={{not this.shouldDisplayNavigation}}
      @hideFooter={{not @displayFooter}}
      @isFullWidth={{true}}
      class="modulix-layout"
    >
      <:banner>
        <CommunicationBanner />
        <InformationBanners @banners={{@banners}} />
      </:banner>
      <:navigation>
        {{#if this.shouldDisplayNavigation}}
          <ModulixNavigation @sections={{this.currentModuleSections}} />
        {{/if}}
      </:navigation>
      <:main>
        {{yield}}
      </:main>
      <:footer>
        {{#if @displayFooter}}
          <Footer />
        {{/if}}
      </:footer>
    </PixAppLayout>
  </template>
}
