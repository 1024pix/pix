import { PixBreadcrumb } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import V2Certificate from 'mon-pix/components/certifications/candidate-certificate/v2-certificate';
import V3Certificate from 'mon-pix/components/certifications/shareable-certificate/v3-certificate';

export default class UserCertificationPage extends Component {
  @service intl;

  get certificate() {
    return this.args.model;
  }

  get links() {
    return [
      {
        route: 'authenticated.certifications',
        label: this.intl.t('pages.certifications-list.title'),
      },
      {
        label: this.intl.t('pages.certificate.title'),
      },
    ];
  }

  <template>
    <main id="main" class="global-page-container" role="main">
      {{#if this.certificate.isV3}}
        <section class="global-page-header global-page-header__breadcrumb">
          <PixBreadcrumb @links={{this.links}} />

          <h1 class="global-page-header__title">
            {{this.certificate.title}}
          </h1>
        </section>
        <V3Certificate @certificate={{this.certificate}} @context="user" />
      {{else}}
        <V2Certificate @model={{this.certificate}} />
      {{/if}}
    </main>
  </template>
}
