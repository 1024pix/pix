import { PixButtonLink } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';

import PageTitle from '../ui/page-title';
import UiPixLoader from '../ui/pix-loader';
import ScoOrganizationParticipantAdd from './add-sco';
import SupOrganizationParticipantAdd from './add-sup';
import ImportBanner from './banner';
import DownloadImportTemplateLink from './download-import-template-link';
import SupOrganizationParticipantReplace from './replace-sup';

export default class Import extends Component {
  @service currentUser;
  @service session;
  @service errorMessages;
  @service intl;
  @service url;

  get showDocumentationLink() {
    return this.currentUser.organization.isScoAndManagingStudents;
  }

  get displayImportMessagePanel() {
    return this.args.organizationImportDetail?.hasError || this.args.organizationImportDetail?.hasWarning;
  }

  get inProgress() {
    return Boolean(this.args.organizationImportDetail?.inProgress);
  }

  get panelClasses() {
    const classes = ['import-students-page__error-panel'];

    if (this.args.organizationImportDetail?.hasWarning) classes.push('import-students-page__error-panel--warning');

    return classes.join(' ');
  }

  get errorDetailList() {
    if (this.args.organizationImportDetail?.hasWarning) {
      const warnings = [];
      const warningsByFields = this.args.organizationImportDetail?.importErrors.reduce((fields, error) => {
        const { field } = error;
        if (!fields[field]) {
          fields[field] = [];
        }
        fields[field].push(error);
        return fields;
      }, {});
      if (warningsByFields.diploma) {
        const diplomas = [...new Set(warningsByFields.diploma.map((warning) => warning.value))].join(', ');
        warnings.push(this.intl.t('pages.organization-participants-import.warnings.diploma', { diplomas }));
      }
      if (warningsByFields['study-scheme']) {
        const studySchemes = [...new Set(warningsByFields['study-scheme'].map((warning) => warning.value))].join(', ');
        warnings.push(this.intl.t('pages.organization-participants-import.warnings.study-scheme', { studySchemes }));
      }
      return warnings;
    }
    return this.args.organizationImportDetail?.importErrors.map((error) =>
      this.errorMessages.getErrorMessage(error.code, error.meta),
    );
  }

  get supportedFormats() {
    if (
      (this.currentUser.isSCOManagingStudents && this.currentUser.isAgriculture) ||
      this.currentUser.isSUPManagingStudents
    ) {
      return ['.csv'];
    } else if (this.currentUser.isSCOManagingStudents) {
      return ['.xml', '.zip'];
    } else if (this.currentUser.hasLearnerImportFeature) {
      /**
       * On choisi de renvoyer une valeur en dur ('.csv') dans le cas de la feature d'import
       * afin de pouvoir avancer sur l'import ONDE. Cela est temporaire. par la suite
       * il faudra récupérer la valeur depuis le champ `fileType` de la table `organization-learner-import-formats`
       * en passant par un endpoint API
       */
      return ['.csv'];
    } else return [];
  }

  get textsByOrganizationType() {
    if (this.currentUser.isSCOManagingStudents || this.currentUser.canAccessMissionsPage) {
      return {
        title: 'pages.organization-participants-import.sco.title',
      };
    } else if (this.currentUser.isSUPManagingStudents) {
      return {
        title: 'pages.organization-participants-import.sup.title',
      };
    } else if (this.currentUser.hasLearnerImportFeature) {
      // ici aussi on gére les traductions en dur pour les imports à format
      // en se basant sur les besoins de l'import onde.
      // à modifier pour avoir des traduction spécifiques
      return {
        title: 'pages.organization-participants-import.pro.title',
      };
    } else {
      return {};
    }
  }

  <template>
    <article class="import-students-page">
      <PageTitle>
        <:title>
          {{t this.textsByOrganizationType.title}}
        </:title>
        <:tools>
          <DownloadImportTemplateLink />
        </:tools>
        <:documentation>
          {{#if this.showDocumentationLink}}

            <PixButtonLink
              @href={{this.url.importStudentsHelpUrl}}
              @variant="tertiary"
              @iconAfter="openNew"
              target="_blank"
              rel="noopener noreferrer"
              class="import-students-page__documentation-link"
            >
              {{t "pages.organization-participants-import.documentation-link"}}
            </PixButtonLink>
          {{/if}}
        </:documentation>
      </PageTitle>

      <ImportBanner
        @organizationImportDetail={{@organizationImportDetail}}
        @errorPanelId="import-error-messages"
        @isLoading={{@isLoading}}
      />

      {{#if @isLoading}}
        <UiPixLoader />
      {{/if}}

      {{#unless @isLoading}}
        <div class="import-students-page__type-list">
          {{#if this.currentUser.isSCOManagingStudents}}
            <ScoOrganizationParticipantAdd
              @importHandler={{@onImportScoStudents}}
              @supportedFormats={{this.supportedFormats}}
              @disabled={{this.inProgress}}
            />
          {{else if this.currentUser.isSUPManagingStudents}}
            <SupOrganizationParticipantAdd
              @importHandler={{@onImportSupStudents}}
              @supportedFormats={{this.supportedFormats}}
              @disabled={{this.inProgress}}
            />
            <SupOrganizationParticipantReplace
              @importHandler={{@onReplaceStudents}}
              @supportedFormats={{this.supportedFormats}}
              @disabled={{this.inProgress}}
            />
          {{else if this.currentUser.hasLearnerImportFeature}}
            <ScoOrganizationParticipantAdd
              @importHandler={{@onImportLearners}}
              @supportedFormats={{this.supportedFormats}}
              @disabled={{this.inProgress}}
            />
          {{/if}}
        </div>
      {{/unless}}

      {{#if this.displayImportMessagePanel}}
        <section id="import-error-messages" class={{this.panelClasses}} aria-live="assertive">
          <h2>{{t "pages.organization-participants-import.error-panel.title"}}</h2>

          <ul class="import-students-page__error-panel-list">
            {{#each this.errorDetailList as |errorElement|}}
              <li class="import-students-page__error-panel-list__item">{{errorElement}}</li>
            {{/each}}
          </ul>
        </section>
      {{/if}}
    </article>
  </template>
}
