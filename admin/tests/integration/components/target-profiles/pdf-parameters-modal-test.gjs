import { render } from '@1024pix/ember-testing-library';
import { click } from '@ember/test-helpers';
import PdfParametersModal from 'pix-admin/components/target-profiles/pdf-parameters-modal';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Target Profiles | PdfParametersModal', function (hooks) {
  setupIntlRenderingTest(hooks);

  test('it should display all available languages', async function (assert) {
    // given
    const onDownload = sinon.stub();
    const onClose = sinon.stub();
    const screen = await render(
      <template>
        <PdfParametersModal
          @displayModal={{true}}
          @onDownloadButtonClicked={{onDownload}}
          @onCloseButtonClicked={{onClose}}
        />
      </template>,
    );

    // when
    await click(screen.getByRole('button', { name: /Langue du référentiel/ }));
    await screen.findByRole('listbox');

    // then
    const languages = screen.getAllByRole('option').map((option) => option.textContent.trim());
    assert.deepEqual(languages, ['Français', 'Anglais', 'Néerlandais', 'Allemand', 'Espagnol', 'Italien']);
  });

  test('it should download the PDF in french by default', async function (assert) {
    // given
    const onDownload = sinon.stub();
    const onClose = sinon.stub();
    const screen = await render(
      <template>
        <PdfParametersModal
          @displayModal={{true}}
          @onDownloadButtonClicked={{onDownload}}
          @onCloseButtonClicked={{onClose}}
        />
      </template>,
    );

    // when
    await click(screen.getByRole('button', { name: 'Télécharger' }));

    // then
    sinon.assert.calledOnceWithExactly(onDownload, 'fr');
    assert.ok(true);
  });

  test('it should download the PDF in the selected language', async function (assert) {
    // given
    const onDownload = sinon.stub();
    const onClose = sinon.stub();
    const screen = await render(
      <template>
        <PdfParametersModal
          @displayModal={{true}}
          @onDownloadButtonClicked={{onDownload}}
          @onCloseButtonClicked={{onClose}}
        />
      </template>,
    );

    // when
    await click(screen.getByRole('button', { name: /Langue du référentiel/ }));
    await screen.findByRole('listbox');
    await click(screen.getByRole('option', { name: 'Allemand' }));
    await click(screen.getByRole('button', { name: 'Télécharger' }));

    // then
    sinon.assert.calledOnceWithExactly(onDownload, 'de');
    assert.ok(true);
  });
});
