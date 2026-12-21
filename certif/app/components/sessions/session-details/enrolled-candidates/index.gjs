import { PixButtonLink, PixIconButton, PixTable, PixTableColumn, PixTooltip } from '@1024pix/nebulix-ember';
import { fn } from '@ember/helper';
import { on } from '@ember/modifier';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import { formatPercentage } from 'pix-certif/helpers/format-percentage';
import formatUtcDate from 'pix-certif/helpers/format-utc-date';

import CandidateDeletionModal from './candidate-deletion-modal';
import CandidateDetails from './candidate-details';
import CandidateEditionModal from './candidate-edition-modal';

const TRANSLATE_PREFIX = 'pages.sessions.detail.candidates';

export default class EnrolledCandidates extends Component {
  @service store;
  @service intl;
  @service router;
  @service pixToast;
  @service featureToggles;
  @tracked shouldDisplayCertificationCandidateDetails = false;
  @tracked shouldDisplayEditCertificationCandidateModal = false;
  @tracked certificationCandidateInDetails = null;
  @tracked certificationCandidateInEditModal = null;
  @tracked candidateToDelete = null;
  @tracked showCandidateDeletionModal = false;

  get caption() {
    if (this.args.shouldDisplayScoStudentRegistration) {
      return this.intl.t('pages.sessions.detail.candidates.list.without-details-description');
    }
    return this.intl.t('pages.sessions.detail.candidates.list.with-details-description');
  }

  @action
  goToEditPage(candidateId, sessionId) {
    this.router.transitionTo('authenticated.sessions.edit-candidate', sessionId, candidateId);
  }

  @action
  formattedCandidateExtratimePercentage(value) {
    return value ? formatPercentage([value]) : '-';
  }

  @action
  toggleDeletionModal(candidate) {
    this.candidateToDelete = candidate;
    this.showCandidateDeletionModal = !this.showCandidateDeletionModal;
  }

  @action
  updateEditCandidateInStagingFieldFromValue(candidateInStaging, field, event) {
    if (this.certificationCandidateInEditModal) {
      this.certificationCandidateInEditModal[field] = event.target.checked;
    }
  }

  @action
  async updateCandidate() {
    try {
      await this.certificationCandidateInEditModal.save({
        adapterOptions: {
          sessionId: this.args.sessionId,
        },
      });
      this.pixToast.sendSuccessNotification({
        message: this.intl.t('pages.sessions.detail.candidates.edit-modal.notifications.success'),
      });
    } catch {
      this.pixToast.sendErrorNotification({
        message: this.intl.t('pages.sessions.detail.candidates.edit-modal.notifications.error'),
      });
    } finally {
      this.closeEditCandidateModal();
      this.args.reloadCertificationCandidate();
    }
  }

  @action
  openCertificationCandidateDetails(candidate) {
    this.shouldDisplayCertificationCandidateDetails = true;
    this.certificationCandidateInDetails = candidate;
  }

  @action
  openEditCertificationCandidateDetailsModal(candidate) {
    this.shouldDisplayEditCertificationCandidateModal = true;
    this.certificationCandidateInEditModal = candidate;
  }

  @action
  closeCertificationCandidateDetails() {
    this.shouldDisplayCertificationCandidateDetails = false;
    this.certificationCandidateInDetails = null;
  }

  @action
  closeEditCandidateModal() {
    this.shouldDisplayEditCertificationCandidateModal = false;
  }

  computeSubscriptionsText = (candidate) => {
    return this.intl.t(`${TRANSLATE_PREFIX}.list.subscriptions.${candidate.subscription}`);
  };

  disabledActionTooltip = (action, candidate) => {
    if (candidate.isLinked) {
      return this.intl.t(`${TRANSLATE_PREFIX}.list.actions.${action}.tooltip`);
    }
    return this.intl.t(`${TRANSLATE_PREFIX}.list.actions.${action}.session-expired-tooltip`);
  };

  @action
  isAccessibilityAdjustmentEnabled(hasCoreScopeSubscription) {
    if (hasCoreScopeSubscription) return true;
    return this.featureToggles.featureToggles?.isPixPlusCandidateA11yEnabled;
  }

  <template>
    <header class='panel-header'>
      <h3 class='panel-header__title'>
        {{t 'pages.sessions.detail.candidates.list.title'}}
        ({{@certificationCandidates.length}})
      </h3>
      {{#if @shouldDisplayScoStudentRegistration}}
        <PixButtonLink
          @route='authenticated.sessions.add-student'
          @model={{@sessionId}}
          @isDisabled={{@disableEnrollCandidate}}
        >
          {{t 'pages.sessions.detail.candidates.list.actions.inscription-multiple.label'}}
        </PixButtonLink>
      {{else}}
        <PixButtonLink
          @route='authenticated.sessions.add-candidate'
          @model={{@sessionId}}
          @isDisabled={{@disableEnrollCandidate}}
        >
          {{t 'pages.sessions.detail.candidates.list.actions.inscription.label'}}
        </PixButtonLink>
      {{/if}}
    </header>
    {{#if @certificationCandidates}}
      <PixTable @data={{@certificationCandidates}} @variant='certif' @caption={{this.caption}}>
        <:columns as |candidate context|>
          <PixTableColumn @context={{context}}>
            <:header>
              {{t 'common.labels.candidate.birth-name'}}
            </:header>
            <:cell>
              {{candidate.lastName}}
            </:cell>
          </PixTableColumn>
          <PixTableColumn @context={{context}}>
            <:header>
              {{t 'common.labels.candidate.firstname'}}
            </:header>
            <:cell>
              {{candidate.firstName}}
            </:cell>
          </PixTableColumn>
          <PixTableColumn @context={{context}} class='table__column--small'>
            <:header>
              {{t 'common.labels.candidate.birth-date'}}
            </:header>
            <:cell>
              {{formatUtcDate candidate.birthdate}}
            </:cell>
          </PixTableColumn>
          {{#if @shouldDisplayScoStudentRegistration}}
            <PixTableColumn @context={{context}}>
              <:header>
                {{t 'common.labels.candidate.birth-city'}}
              </:header>
              <:cell>
                {{candidate.birthCity}}
              </:cell>
            </PixTableColumn>
            <PixTableColumn @context={{context}}>
              <:header>
                {{t 'common.labels.candidate.birth-country'}}
              </:header>
              <:cell>
                {{candidate.birthCountry}}
              </:cell>
            </PixTableColumn>
          {{/if}}
          {{#unless @shouldDisplayScoStudentRegistration}}
            <PixTableColumn @context={{context}} class='table__column'>
              <:header>
                {{t 'common.forms.certification-labels.email-results'}}
              </:header>
              <:cell>
                {{candidate.resultRecipientEmail}}
              </:cell>
            </PixTableColumn>
          {{/unless}}
          <PixTableColumn @context={{context}} class='table__column--small'>
            <:header>
              {{t 'common.forms.certification-labels.extratime'}}
            </:header>
            <:cell>
              {{this.formattedCandidateExtratimePercentage candidate.extraTimePercentage}}
            </:cell>
          </PixTableColumn>
          <PixTableColumn @context={{context}} class='table__column--small'>
            <:header>
              {{t 'common.forms.certification-labels.accessibility'}}
            </:header>
            <:cell>
              {{candidate.accessibilityAdjustmentNeededLabel}}
            </:cell>
          </PixTableColumn>
          <PixTableColumn @context={{context}} class='table__column'>
            <:header>
              <span class='certification-candidates-table__selected-subscriptions'>
                {{t 'common.forms.certification-labels.selected-subscriptions'}}
              </span>
            </:header>
            <:cell>
              {{this.computeSubscriptionsText candidate}}
            </:cell>
          </PixTableColumn>
          <PixTableColumn @context={{context}}>
            <:header>
              Actions
            </:header>
            <:cell>
              <div class='certification-candidates-actions'>
                {{#unless @shouldDisplayScoStudentRegistration}}
                  <PixIconButton
                    @iconName='eye'
                    @plainIcon={{true}}
                    @triggerAction={{fn this.openCertificationCandidateDetails candidate}}
                    @ariaLabel='{{t
                      "pages.sessions.detail.candidates.list.actions.details.extra-information"
                    }} {{candidate.firstName}} {{candidate.lastName}}'
                    aria-describedby='tooltip-edit-student-button'
                  />
                {{/unless}}
                {{#if (this.isAccessibilityAdjustmentEnabled candidate.hasCoreScopeSubscription)}}
                  {{#if candidate.canBeUpdated}}
                    {{#if this.featureToggles.featureToggles.isCandidateEditionEnabled}}
                      <PixIconButton
                        @iconName='edit'
                        @plainIcon={{true}}
                        {{on 'click' (fn this.goToEditPage candidate.id @sessionId)}}
                        @ariaLabel='{{t
                          "pages.sessions.detail.candidates.list.actions.edit.extra-information"
                        }} {{candidate.firstName}} {{candidate.lastName}}'
                      />
                    {{else}}
                      <PixIconButton
                        @iconName='edit'
                        @plainIcon={{true}}
                        {{on 'click' (fn this.openEditCertificationCandidateDetailsModal candidate)}}
                        @ariaLabel='{{t
                          "pages.sessions.detail.candidates.list.actions.edit.extra-information"
                        }} {{candidate.firstName}} {{candidate.lastName}}'
                      />
                    {{/if}}
                  {{else}}
                    <PixTooltip @position='left' @isInline={{true}} @id='tooltip-edit-student-button'>
                      <:triggerElement>
                        <PixIconButton
                          @iconName='edit'
                          @plainIcon={{true}}
                          @ariaLabel='{{t
                            "pages.sessions.detail.candidates.list.actions.edit.extra-information"
                          }} {{candidate.firstName}} {{candidate.lastName}}'
                          disabled
                          aria-describedby='tooltip-edit-student-button'
                        />
                      </:triggerElement>
                      <:tooltip>{{this.disabledActionTooltip 'edit' candidate}}</:tooltip>
                    </PixTooltip>
                  {{/if}}
                {{/if}}
                {{#if candidate.canBeDeleted}}
                  <PixIconButton
                    @iconName='delete'
                    @plainIcon={{true}}
                    {{on 'click' (fn this.toggleDeletionModal candidate)}}
                    @ariaLabel='{{t
                      "pages.sessions.detail.candidates.list.actions.delete.extra-information"
                    }} {{candidate.firstName}} {{candidate.lastName}}'
                  />
                {{else}}
                  <PixTooltip @position='left' @isInline={{true}} @id='tooltip-delete-student-button'>
                    <:triggerElement>
                      <PixIconButton
                        @iconName='delete'
                        @plainIcon={{true}}
                        @ariaLabel='{{t
                          "pages.sessions.detail.candidates.list.actions.delete.extra-information"
                        }} {{candidate.firstName}} {{candidate.lastName}}'
                        disabled
                        aria-describedby='tooltip-delete-student-button'
                      />
                    </:triggerElement>
                    <:tooltip>{{this.disabledActionTooltip 'delete' candidate}}</:tooltip>
                  </PixTooltip>
                {{/if}}
              </div>
            </:cell>
          </PixTableColumn>
        </:columns>
      </PixTable>
    {{else}}
      <div class='table__empty content-text'>
        <p>{{t 'pages.sessions.detail.candidates.list.empty'}}</p>
      </div>
    {{/if}}

    {{#if this.shouldDisplayCertificationCandidateDetails}}
      <CandidateDetails
        @showCandidateDetails={{this.shouldDisplayCertificationCandidateDetails}}
        @closeCandidateDetails={{this.closeCertificationCandidateDetails}}
        @candidate={{this.certificationCandidateInDetails}}
      />
    {{/if}}

    <CandidateEditionModal
      @showModal={{this.shouldDisplayEditCertificationCandidateModal}}
      @closeModal={{this.closeEditCandidateModal}}
      @candidate={{this.certificationCandidateInEditModal}}
      @updateCandidateDataFromValue={{this.updateEditCandidateInStagingFieldFromValue}}
      @updateCandidate={{this.updateCandidate}}
    />

    <CandidateDeletionModal
      @showModal={{this.showCandidateDeletionModal}}
      @toggleModal={{this.toggleDeletionModal}}
      @candidate={{this.candidateToDelete}}
    />
  </template>
}
