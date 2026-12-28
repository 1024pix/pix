import { PixBlock, PixTag } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import { not } from 'ember-truth-helpers';

import CandidateGlobalLevel from '../certificate-information/candidate-global-level';
import CompetencesDetails from '../certificate-information/competences-details';
import GlobalLevelGauge from '../certificate-information/global-level-gauge';
import PixScoreHexagon from '../certificate-information/pix-score-hexagon';
import CertificateHero from './certificate-hero';
import ResultsInfos from './results-infos';
import PixPlusCertificate from './v3-pix-plus-certificate';

export default class V3Certificate extends Component {
  @service intl;

  get isUserCertificate() {
    return this.args.context === 'user';
  }

  get coreSubTitle() {
    if (!this.isUserCertificate) {
      return this.intl.t('pages.certificate.obtained-certification.shareable-core');
    }
    if (this.args.certificate.globalLevelLabel) {
      return this.intl.t('pages.certificate.global.explanation.default');
    }
    return this.intl.t('pages.certificate.global.explanation.pre-beginner-level');
  }

  <template>
    <section class="v3-shareable-certificate">
      {{#if @certificate.hasPixPlusFramework}}
        <PixPlusCertificate @certificate={{@certificate}} @context={{@context}} />
      {{else}}
        <CertificateHero
          @certificate={{@certificate}}
          @subTitle={{this.coreSubTitle}}
          @isUserCertificate={{this.isUserCertificate}}
          @hideCongratulations={{not @certificate.globalLevelLabel}}
        >
          <:score>
            <PixScoreHexagon @pixScore={{@certificate.pixScore}} />
            {{#if @certificate.globalLevelLabel}}
              <PixTag @color="green">{{@certificate.globalLevelLabel}}</PixTag>
            {{/if}}
          </:score>
        </CertificateHero>

        {{#if this.isUserCertificate}}
          <CandidateGlobalLevel @certificate={{@certificate}} />
        {{else}}
          <PixBlock class="v3-shareable-certificate__global-level">
            <h2 class="pix-title-xs">
              {{t "pages.certificate.global.progress-bar-explanation.shareable-progress-bar-title"}}
            </h2>
            <p class="pix-body-m">
              {{t "pages.certificate.global.progress-bar-explanation.shareable-progress-bar-description"}}
            </p>
            <GlobalLevelGauge @certificate={{@certificate}} />
          </PixBlock>
        {{/if}}

        {{#if @certificate.globalLevelLabel}}
          <ResultsInfos @summary={{@certificate.globalSummaryLabel}}>
            <:tag><PixTag>{{@certificate.globalLevelLabel}}</PixTag></:tag>
            <:description><p>{{@certificate.globalDescriptionLabel}}</p></:description>
          </ResultsInfos>
        {{/if}}

        <section class="v3-candidate-certificate__complementary">
          {{#if @certificate.resultCompetenceTree}}
            <CompetencesDetails @certificate={{@certificate}} @isShareableContext={{not this.isUserCertificate}} />
          {{/if}}

          {{#if @certificate.acquiredComplementaryCertification}}
            <section>
              <h2 class="v3-candidate-certificate-complementary__title">
                {{t "pages.certificate.complementary.title"}}
              </h2>
              <p class="v3-candidate-certificate-complementary__description">
                {{t "pages.certificate.complementary.clea"}}
              </p>
              <PixBlock class="v3-candidate-certificate-complementary__information">
                <div class="v3-complementary-certification-details-image">
                  <img
                    src={{@certificate.acquiredComplementaryCertification}}
                    alt="{{t 'pages.certificate.complementary.alternative'}}"
                  />
                </div>
              </PixBlock>
            </section>
          {{/if}}
        </section>
      {{/if}}
    </section>
  </template>
}
