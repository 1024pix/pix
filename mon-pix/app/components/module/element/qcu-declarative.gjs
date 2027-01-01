import { PixIcon } from '@1024pix/nebulix-ember';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import ProposalButton from 'mon-pix/components/module/component/proposal-button';
import ModulixFeedback from 'mon-pix/components/module/feedback';

import { htmlUnsafe } from '../../../helpers/html-unsafe';
import { VERIFY_RESPONSE_DELAY } from '../component/element';
import ModuleElement from './module-element';

export default class ModuleQcuDeclarative extends ModuleElement {
  @tracked selectedProposalId = null;
  @tracked shouldDisplayFeedback = false;
  @tracked reportInfo = {};

  @service passageEvents;
  @service modulixPreviewMode;

  get selectedProposalFeedback() {
    return this.element.proposals.find((proposal) => proposal.id === this.selectedProposalId).feedback;
  }

  get selectedProposalAnswer() {
    return this.element.proposals.find((proposal) => proposal.id === this.selectedProposalId).content;
  }

  @action
  isProposalSelected(proposalId) {
    return this.selectedProposalId === proposalId;
  }

  @action
  async onAnswer(event) {
    event.preventDefault();
    this.selectedProposalId = event.submitter.value;
    this.reportInfo = {
      answer: this.selectedProposalAnswer,
      elementId: this.element.id,
    };

    await this.waitFor(VERIFY_RESPONSE_DELAY);
    await this.args.onAnswer({ element: this.element });

    this.shouldDisplayFeedback = true;
    this.passageEvents.record({
      type: 'QCU_DECLARATIVE_ANSWERED',
      data: {
        elementId: this.element.id,
        answer: this.selectedProposalAnswer,
      },
    });
  }

  get isAnswered() {
    return this.selectedProposalId !== null;
  }

  waitFor(duration) {
    return new Promise((resolve) => setTimeout(resolve, duration));
  }

  <template>
    <form class="element-qcu-declarative" onSubmit={{this.onAnswer}} aria-describedby="instruction-{{this.element.id}}">
      <fieldset>
        <legend class="screen-reader-only">
          {{t "pages.modulix.qcuDeclarative.direction"}}
        </legend>
        <p class="element-qcu-declarative__instruction" id="instruction-{{this.element.id}}">
          {{htmlUnsafe this.element.instruction}}
        </p>
        <p class="element-qcu-declarative__complementary-instruction">
          <span>
            <PixIcon @name="info" @plainIcon={{true}} @ariaHidden={{true}} class="info-icon" />
            {{t "pages.modulix.qcuDeclarative.complementaryInstruction"}}
          </span>
        </p>
        <div class="element-qcu-declarative__{{this.proposalsStyle}}">
          {{#each this.element.proposals as |proposal|}}
            <ProposalButton
              @proposal={{proposal}}
              @isDisabled={{this.isAnswered}}
              @isSelected={{this.isProposalSelected proposal.id}}
            />
            {{#if this.modulixPreviewMode.isEnabled}}
              <ModulixFeedback @feedback={{proposal.feedback}} />
            {{/if}}
          {{/each}}
        </div>
      </fieldset>
    </form>
    {{#if this.shouldDisplayFeedback}}
      <ModulixFeedback @feedback={{this.selectedProposalFeedback}} @reportInfo={{this.reportInfo}} />

    {{/if}}
  </template>
}
