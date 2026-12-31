import { render } from '@1024pix/ember-testing-library';
// eslint-disable-next-line no-restricted-imports
import { click, find, findAll } from '@ember/test-helpers';
import ModulixVideoElement from 'mon-pix/components/module/element/video';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';
import { waitForDialogClose } from '../../../helpers/wait-for';

module('Integration | Component | Module | Video', function (hooks) {
  setupIntlRenderingTest(hooks);

  let passageEventService, passageEventRecordStub;

  hooks.beforeEach(function () {
    passageEventService = this.owner.lookup('service:passageEvents');
    passageEventRecordStub = sinon.stub(passageEventService, 'record');
  });

  hooks.afterEach(function () {
    passageEventRecordStub.restore();
  });

  test('should display a video', async function (assert) {
    // given
    const url = 'https://videos.pix.fr/modulix/placeholder-video.mp4';

    const videoElement = {
      id: 'video-id',
      url,
      title: 'title',
      subtitles: 'subtitles',
      transcription: '',
    };

    //  when
    const screen = await render(<template><ModulixVideoElement @video={{videoElement}} /></template>);

    // then
    assert.ok(screen);
    assert.strictEqual(findAll('.element-video').length, 1);
    assert.ok(document.getElementsByClassName('pix-video-player'));
    assert.dom(screen.getByText('title')).hasAttribute('id', 'video-title-video-id');
    assert.dom('video').hasAttribute('aria-labelledby', 'video-title-video-id');
  });

  test('should be able to use the subtitles track when provided', async function (assert) {
    // given
    const url = 'https://videos.pix.fr/modulix/placeholder-video.mp4';

    const videoElement = {
      url,
      title: 'title',
      subtitles: 'https://videos.pix.fr/modulix/placeholder-video.vtt',
      transcription: 'transcription',
    };

    //  when
    await render(<template><ModulixVideoElement @video={{videoElement}} /></template>);

    // then
    assert.dom('video > track').exists();
  });

  test('should not be able to use the subtitles track when there is none', async function (assert) {
    // given
    const url = 'https://videos.pix.fr/modulix/placeholder-video.mp4';

    const videoElement = {
      url,
      title: 'title',
      subtitles: '',
      transcription: 'transcription',
    };

    //  when
    await render(<template><ModulixVideoElement @video={{videoElement}} /></template>);

    // then
    assert.dom('video > track').doesNotExist();
  });

  test('should be able to open and close the modal for transcription', async function (assert) {
    // given
    const url = 'https://videos.pix.fr/modulix/placeholder-video.mp4';

    const videoElement = {
      url,
      title: 'title',
      subtitles: 'subtitles',
      transcription: 'transcription',
    };
    const onVideoTranscriptionOpenStub = sinon.stub();

    //  when
    const screen = await render(
      <template>
        <ModulixVideoElement @video={{videoElement}} @onTranscriptionOpen={{onVideoTranscriptionOpenStub}} />
      </template>,
    );

    // then
    await click(screen.getByRole('button', { name: 'Afficher la transcription' }));
    assert.ok(await screen.findByRole('dialog'));
    assert.ok(screen.getByText('transcription'));
    assert.ok(onVideoTranscriptionOpenStub.calledOnce);

    await click(screen.getByRole('button', { name: 'Fermer' }));
    await waitForDialogClose();

    assert.dom(screen.queryByRole('dialog')).doesNotExist();
  });

  test('should not be able to open the modal if there is no transcription', async function (assert) {
    // given
    const url = 'https://videos.pix.fr/modulix/placeholder-video.mp4';

    const videoElement = {
      url,
      title: 'title',
      subtitles: 'subtitles',
      transcription: '',
    };

    //  when
    const screen = await render(<template><ModulixVideoElement @video={{videoElement}} /></template>);

    // then
    const transcriptionButton = await screen.queryByRole('button', { name: 'Afficher la transcription' });
    assert.dom(transcriptionButton).doesNotExist();
  });

  module('when video has a poster', function () {
    test('video element has a data-poster attribute', async function (assert) {
      // given
      const url = 'https://videos.pix.fr/modulix/placeholder-video.mp4';

      const videoElement = {
        url,
        title: 'title',
        subtitles: 'subtitles',
        transcription: '',
        poster: 'https://example.org/modulix/video-poster.jpg',
      };

      //  when
      await render(<template><ModulixVideoElement @video={{videoElement}} /></template>);

      // then
      assert.dom('video').hasAttribute('poster', 'https://example.org/modulix/video-poster.jpg');
    });
  });

  module('when the video is played', function () {
    test('should record a passage event', async function (assert) {
      // given
      const videoElement = {
        id: 'id',
        url: 'https://videos.pix.fr/modulix/placeholder-video.mp4',
        title: 'title',
        subtitles: 'subtitles',
        transcription: '',
        poster: 'https://example.org/modulix/video-poster.jpg',
      };
      await render(<template><ModulixVideoElement @video={{videoElement}} /></template>);
      const video = find(`#${videoElement.id}`);

      //  when
      const event = new Event('play');
      video.dispatchEvent(event);
      video.dispatchEvent(event);
      video.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, 0));

      // then
      sinon.assert.calledOnce(passageEventRecordStub);
      sinon.assert.calledWithExactly(passageEventRecordStub, {
        type: 'VIDEO_PLAYED',
        data: {
          elementId: videoElement.id,
        },
      });
      assert.ok(true);
    });
  });
});
