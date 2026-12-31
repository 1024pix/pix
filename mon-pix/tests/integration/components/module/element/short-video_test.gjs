import { render } from '@1024pix/ember-testing-library';
// eslint-disable-next-line no-restricted-imports
import { click, find, triggerEvent } from '@ember/test-helpers';
import ModulixShortVideo from 'mon-pix/components/module/element/short-video';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../../helpers/setup-intl-rendering';

module('Integration | Component | Module | ShortVideo', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it should display a video element with autoplay and loop attribute', async function (assert) {
    // given
    const element = { url: 'https://assets.pix.org/modules/placeholder-video.mp4' };

    // when
    await render(<template><ModulixShortVideo @element={{element}} /></template>);

    // then
    assert.dom('video').hasAttribute('autoplay');
    assert.dom('video').hasAttribute('loop');
    assert.dom('video').doesNotHaveAttribute('muted');
  });

  test('it should display a video element with src attribute', async function (assert) {
    // given
    const element = {
      url: 'https://assets.pix.org/modules/placeholder-video.mp4',
    };

    // when
    await render(<template><ModulixShortVideo @element={{element}} /></template>);
    // then
    assert.dom('video').hasAttribute('src', 'https://assets.pix.org/modules/placeholder-video.mp4');
  });

  module('playback control', function (hooks) {
    const element = { url: 'https://assets.pix.org/modules/placeholder-video.mp4' };

    hooks.afterEach(function () {
      sinon.restore();
    });

    test('it should let the user pause then play the video', async function (assert) {
      // given
      const screen = await render(<template><ModulixShortVideo @element={{element}} /></template>);
      const video = find('video');
      let isPaused = false;
      Object.defineProperty(video, 'paused', { configurable: true, get: () => isPaused });
      const pause = sinon.stub(video, 'pause');
      const play = sinon.stub(video, 'play').resolves();
      await triggerEvent(video, 'play');

      // when
      await click(screen.getByRole('button', { name: t('pages.modulix.buttons.short-video.pause') }));

      // then
      sinon.assert.calledOnce(pause);

      // when
      isPaused = true;
      await triggerEvent(video, 'pause');
      await click(screen.getByRole('button', { name: t('pages.modulix.buttons.short-video.play') }));

      // then
      sinon.assert.calledOnce(play);
      assert.dom(screen.queryByRole('button', { name: t('pages.modulix.buttons.short-video.pause') })).doesNotExist();
    });

    test('it should not start automatically when the user prefers reduced motion', async function (assert) {
      // given
      sinon
        .stub(window, 'matchMedia')
        .callThrough()
        .withArgs('(prefers-reduced-motion: reduce)')
        .returns({ matches: true });

      // when
      const screen = await render(<template><ModulixShortVideo @element={{element}} /></template>);

      // then
      assert.dom('video').doesNotHaveAttribute('autoplay');
      assert.dom(screen.getByRole('button', { name: t('pages.modulix.buttons.short-video.play') })).exists();
    });
  });

  module('when the video url is missing', function () {
    test('it should not display the video and display a fallback message', async function (assert) {
      // given
      const element = { url: null, transcription: 'transcription' };

      // when
      const screen = await render(<template><ModulixShortVideo @element={{element}} /></template>);

      // then
      assert.dom('video').doesNotExist();
      assert.dom(screen.getByText(t('pages.modulix.elements.short-video.missing-content'))).exists();
      assert.dom(screen.getByText(t('pages.modulix.elements.short-video.consult-transcription'))).exists();
    });
  });

  module('when the video fails to load', function () {
    test('it should hide the video and display a fallback message', async function (assert) {
      // given
      const element = { url: 'https://assets.pix.org/modules/placeholder-video.mp4', transcription: 'transcription' };

      // when
      const screen = await render(<template><ModulixShortVideo @element={{element}} /></template>);

      // then
      assert.dom('video').exists();
      assert.dom(screen.queryByText(t('pages.modulix.elements.short-video.missing-content'))).doesNotExist();

      // when
      await triggerEvent('video', 'error');

      // then
      assert.dom('video').doesNotExist();
      assert.dom(screen.getByText(t('pages.modulix.elements.short-video.missing-content'))).exists();
      assert.dom(screen.getByText(t('pages.modulix.elements.short-video.consult-transcription'))).exists();
    });
  });

  test('should be able to use the modal for transcription', async function (assert) {
    // given
    const url = 'https://assets.pix.org/modules/placeholder-video.mp4';

    const shortVideoId = 'id';
    const shortVideoElement = {
      id: shortVideoId,
      url,
      title: 'title',
      transcription: 'transcription',
    };

    const passageEventService = this.owner.lookup('service:passageEvents');
    const passageEventRecordStub = sinon.stub(passageEventService, 'record');

    const metricsService = this.owner.lookup('service:pix-metrics');
    const trackEventStub = sinon.stub(metricsService, 'trackEvent');

    //  when
    const screen = await render(<template><ModulixShortVideo @element={{shortVideoElement}} /></template>);

    // then
    await click(screen.getByRole('button', { name: 'Afficher la transcription' }));
    assert.ok(await screen.findByRole('dialog'));
    assert.ok(screen.getByText('transcription'));
    sinon.assert.calledWithExactly(passageEventRecordStub, {
      type: 'SHORT_VIDEO_TRANSCRIPTION_OPENED',
      data: {
        elementId: shortVideoElement.id,
      },
    });
    sinon.assert.calledWithExactly(trackEventStub, 'Clic sur le bouton transcription d’une vidéo courte', {
      category: 'Modulix',
      elementId: shortVideoId,
    });
  });

  module('when the component does not have a transcription text', function () {
    test('it should hide the transcription button', async function (assert) {
      // given
      const url = 'https://assets.pix.org/modules/placeholder-video.mp4';

      const shortVideoId = 'id';
      const shortVideoElement = {
        id: shortVideoId,
        url,
        title: 'title',
        transcription: '',
      };

      //  when
      const screen = await render(<template><ModulixShortVideo @element={{shortVideoElement}} /></template>);

      // then
      assert.dom(screen.queryByRole('button', { name: 'Afficher la transcription' })).doesNotExist();
    });
  });

  test('it should name the video with its visible title', async function (assert) {
    // given
    const element = { id: 'video-id', title: 'Ma vidéo', url: 'https://assets.pix.org/modules/placeholder-video.mp4' };

    // when
    const screen = await render(<template><ModulixShortVideo @element={{element}} /></template>);

    // then
    assert.dom(screen.getByText('Ma vidéo')).hasAttribute('id', 'video-title-video-id');
    assert.dom('video').hasAttribute('aria-labelledby', 'video-title-video-id');
  });
});
