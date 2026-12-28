import { PixTag } from '@1024pix/nebulix-ember';
import { t } from 'ember-intl';
import { not } from 'ember-truth-helpers';

import CandidateGlobalLevel from '../certificate-information/candidate-global-level';
import CleaCertification from '../certificate-information/clea-certification';
import CompetencesDetails from '../certificate-information/competences-details';
import PixScoreHexagon from '../certificate-information/pix-score-hexagon';
import CertificateHero from '../shareable-certificate/certificate-hero';
import ResultsInfos from '../shareable-certificate/results-infos';

<template>
  <section class="v3-candidate-certificate">
    <CertificateHero
      @certificate={{@certificate}}
      @subTitle={{if
        @certificate.globalLevelLabel
        (t "pages.certificate.global.explanation.default")
        (t "pages.certificate.global.explanation.pre-beginner-level")
      }}
      @isUserCertificate={{true}}
      @hideCongratulations={{not @certificate.globalLevelLabel}}
    >
      <:score>
        <PixScoreHexagon @pixScore={{@certificate.pixScore}} />
        {{#if @certificate.globalLevelLabel}}
          <PixTag @color="green">{{@certificate.globalLevelLabel}}</PixTag>
        {{/if}}
      </:score>
    </CertificateHero>

    <CandidateGlobalLevel @certificate={{@certificate}} />

    {{#if @certificate.globalLevelLabel}}
      <ResultsInfos @summary={{@certificate.globalSummaryLabel}}>
        <:tag><PixTag>{{@certificate.globalLevelLabel}}</PixTag></:tag>
        <:description><p>{{@certificate.globalDescriptionLabel}}</p></:description>
      </ResultsInfos>
    {{/if}}

    <section class="v3-candidate-certificate__complementary">
      {{#if @certificate.resultCompetenceTree}}
        <CompetencesDetails @certificate={{@certificate}} />
      {{/if}}

      {{#if @certificate.acquiredComplementaryCertification}}
        <CleaCertification @certificate={{@certificate}} />
      {{/if}}
    </section>
  </section>
</template>
