import { PixIcon } from '@1024pix/nebulix-ember';
import Component from '@glimmer/component';
import t from 'ember-intl/helpers/t';
import FocusIcon from 'mon-pix/components/challenge/mode/focus-icon';

export default class FocusAlertBanner extends Component {
  get isNotCertification() {
    return !this.args.isCertification;
  }

  get isV2Certification() {
    return this.args.certificationVersion === 2;
  }

  get isV3CertificationAdjustedForAccessibility() {
    return this.args.certificationVersion === 3 && this.args.isAdjustedCourseForAccessibility;
  }

  get isV3CertificationNotAdjusted() {
    return this.args.certificationVersion === 3 && !this.args.isAdjustedCourseForAccessibility;
  }

  <template>
    <div aria-live="assertive" class="focus-alert-banner pix-body-l pix-body-weight-bold">
      {{#if @isAboutToFocusOut}}
        <div class="focus-alert-banner__content focus-alert-banner__content--info">
          <div class="focus-alert-banner__icon-wrapper">
            <FocusIcon />
          </div>
          <p>
            {{t "components.challenge.focus-out-alert-banner.message"}}
          </p>
        </div>
      {{else if @hasFocusedOutOfWindow}}
        <div class="focus-alert-banner__content focus-alert-banner__content--warning">
          <PixIcon @name="warning" @plainIcon={{true}} />
          <p>
            {{#if this.isNotCertification}}
              {{t "pages.challenge.has-focused-out-of-window.default"}}
            {{/if}}

            {{#if this.isV2Certification}}
              {{t "pages.challenge.has-focused-out-of-window.certification"}}
            {{/if}}

            {{#if this.isV3CertificationAdjustedForAccessibility}}
              {{t "pages.challenge.has-focused-out-of-window.v3-accessible-certification"}}
            {{/if}}

            {{#if this.isV3CertificationNotAdjusted}}
              {{t "pages.challenge.has-focused-out-of-window.v3-certification"}}
            {{/if}}
          </p>
        </div>
      {{/if}}
    </div>
  </template>
}
