import { PixButton, PixModal } from '@1024pix/nebulix-ember';
import { concat } from '@ember/helper';
import { on } from '@ember/modifier';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import { modifier } from 'ember-modifier';
import { htmlUnsafe } from 'mon-pix/helpers/html-unsafe';

import ModuleElement from './module-element';

export default class ModulixShortVideoElement extends ModuleElement {
  @tracked modalIsOpen = false;
  @tracked videoHasError = false;
  @tracked isPlaying = false;
  @service passageEvents;
  @service pixMetrics;

  shouldAutoplay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  video = null;

  registerVideo = modifier((element) => {
    this.video = element;
  });

  get shouldShowFallback() {
    return !this.args.element?.url || this.videoHasError;
  }

  @action
  onVideoError(event) {
    event.stopPropagation();
    this.videoHasError = true;
  }

  @action
  updatePlayingState() {
    this.isPlaying = !this.video.paused;
  }

  @action
  togglePlayback() {
    if (this.video.paused) {
      // Loading failures are already handled by the video "error" event
      this.video.play().catch(() => {});
    } else {
      this.video.pause();
    }
  }

  @action
  showModal() {
    this.modalIsOpen = true;

    this.passageEvents.record({
      type: 'SHORT_VIDEO_TRANSCRIPTION_OPENED',
      data: {
        elementId: this.args.element.id,
      },
    });

    this.pixMetrics.trackEvent('Clic sur le bouton transcription d’une vidéo courte', {
      category: 'Modulix',
      elementId: this.args.element.id,
    });
  }

  @action
  closeModal() {
    this.modalIsOpen = false;
  }

  get hasTranscriptionText() {
    return Boolean(this.args.element.transcription);
  }

  <template>
    <div class="element-short-video">
      {{#if @element.title}}
        <p id="video-title-{{@element.id}}" class="element-short-video__title">{{@element.title}}</p>
      {{/if}}
      {{#if this.shouldShowFallback}}
        <div class="element-short-video__missing-content" role="status">
          <p>{{t "pages.modulix.elements.short-video.missing-content"}}</p>
          <p>{{t "pages.modulix.elements.short-video.consult-transcription"}}</p>
        </div>
      {{else}}
        <video
          class="element-short-video__video"
          aria-labelledby={{if @element.title (concat "video-title-" @element.id)}}
          autoplay={{this.shouldAutoplay}}
          loop
          muted={{true}}
          src={{@element.url}}
          {{this.registerVideo}}
          {{on "play" this.updatePlayingState}}
          {{on "pause" this.updatePlayingState}}
          {{on "error" this.onVideoError}}
        ></video>
        <PixButton
          @variant="tertiary"
          @iconBefore={{if this.isPlaying "pauseCircle" "playCircle"}}
          @triggerAction={{this.togglePlayback}}
        >
          {{if
            this.isPlaying
            (t "pages.modulix.buttons.short-video.pause")
            (t "pages.modulix.buttons.short-video.play")
          }}
        </PixButton>
      {{/if}}
      {{#if this.hasTranscriptionText}}
        <PixButton @variant="tertiary" @triggerAction={{this.showModal}}>
          {{t "pages.modulix.buttons.element.transcription"}}
        </PixButton>
      {{/if}}
      <PixModal
        @title={{t "pages.modulix.modals.transcription.title"}}
        @showModal={{this.modalIsOpen}}
        @onCloseButtonClick={{this.closeModal}}
      >
        <:content>
          {{htmlUnsafe @element.transcription}}
        </:content>
      </PixModal>
    </div>
  </template>
}
