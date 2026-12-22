import { render, within } from '@1024pix/ember-testing-library';
import Service from '@ember/service';
import { click, fillIn } from '@ember/test-helpers';
import CandidateForm from 'pix-certif/components/sessions/session-details/enrolled-candidates/candidate-form';
import { t } from 'pix-certif/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import { stubFeatureTogglesService } from '../../../../../helpers/service-stubs';
import setupIntlRenderingTest from '../../../../../helpers/setup-intl-rendering';

module('Integration | Component | Sessions | SessionDetails | EnrolledCandidates | candidate-form', function (hooks) {
  setupIntlRenderingTest(hooks);

  hooks.beforeEach(async function () {
    const store = this.owner.lookup('service:store');

    class CurrentUserStub extends Service {
      currentAllowedCertificationCenterAccess = store.createRecord('allowed-certification-center-access', {
        type: 'SUP',
        habilitations: [
          { id: '0', label: 'Pix+ Droit', key: 'DROIT' },
          { id: '1', label: 'Pix+ Professionnels de Santé', key: 'PRO_SANTE' },
        ],
      });
    }

    this.owner.register('service:current-user', CurrentUserStub);
  });

  test('it shows candidate form', async function (assert) {
    // given
    const countries = [];

    // when
    const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

    // then
    assert.dom(screen.getByRole('textbox', { name: 'Nom de naissance *' })).exists();
    assert.dom(screen.getByRole('textbox', { name: 'Prénom *' })).exists();
    assert.dom(screen.getByRole('radio', { name: 'Homme' })).exists();
    assert.dom(screen.getByRole('radio', { name: 'Femme' })).exists();
    assert.dom(screen.getByLabelText('Date de naissance *')).exists();
    assert.dom(screen.getByRole('button', { name: 'Pays de naissance *' })).exists();
    assert.dom(screen.getByRole('radio', { name: 'Code INSEE' })).exists();
    assert.dom(screen.getByRole('radio', { name: 'Code postal' })).exists();
    assert.dom(screen.getByRole('textbox', { name: 'Code INSEE de naissance *' })).exists();
    assert.dom(screen.getByRole('textbox', { name: 'Identifiant local (numéro étudiant, matricule)' })).exists();
    assert.dom(screen.getByRole('textbox', { name: 'Temps majoré (%)' })).exists();
    assert.dom(screen.getByRole('textbox', { name: /E-mail du prescripteur/ })).exists();
    assert
      .dom(screen.getByText(/Les candidats verront leurs résultats affichés directement sur leur compte Pix/))
      .exists();
    assert.dom(screen.queryByRole('textbox', { name: /E-mail de convocation/ })).doesNotExist();
  });

  test('it describes the accessibility adjustment option', async function (assert) {
    // given
    const countries = [];

    // when
    const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

    // then
    const title = t('pages.sessions.detail.candidates.add-form.accessibility-adjustment-title');
    const description = t('pages.sessions.detail.candidates.add-form.accessibility-adjustment-description');
    const accessibilityAdjustmentGroup = screen.getByRole('group', { name: `${title} ${description}` });
    assert
      .dom(
        within(accessibilityAdjustmentGroup).getByRole('checkbox', {
          name: t('common.forms.certification-labels.accessibility-adjustment-needed'),
        }),
      )
      .exists();
  });

  test('it should have some inputs required', async function (assert) {
    // given
    const countries = [];

    // when
    const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

    // then
    assert.dom(screen.getByRole('textbox', { name: 'Nom de naissance *' })).hasAttribute('required');
    assert.dom(screen.getByRole('textbox', { name: 'Prénom *' })).hasAttribute('required');
    assert.dom(screen.getByLabelText('Date de naissance *')).hasAttribute('required');
    assert.dom(screen.getByRole('radio', { name: 'Femme' })).hasAttribute('required');
    assert.dom(screen.getByRole('textbox', { name: 'Code INSEE de naissance *' })).hasAttribute('required');
    assert.dom(screen.getByRole('radio', { name: 'Gratuite' })).hasAttribute('required');
    assert.dom(screen.getByRole('radio', { name: 'Payante' })).hasAttribute('required');
    assert.dom(screen.getByRole('radio', { name: 'Prépayée' })).hasAttribute('required');

    assert.dom(screen.getByRole('radio', { name: 'Certification Pix' })).hasAttribute('required');
    assert.dom(screen.getByRole('radio', { name: 'Pix+ Droit' })).hasAttribute('required');
    assert.dom(screen.getByRole('radio', { name: 'Pix+ Professionnels de Santé' })).hasAttribute('required');
  });

  module('when the form is filled', function () {
    test('it should submit a student', async function (assert) {
      // given
      const candidateData = {
        firstName: 'Lara',
        lastName: 'Pafromage',
        birthdate: '1985-08-23',
        birthCity: null,
        birthCountry: 'FRANCE',
        birthInseeCode: '59386',
        birthPostalCode: null,
        resultRecipientEmail: 'eddy.thaurial@example.com',
        externalId: '11AA2233',
        extraTimePercentage: '20',
        sex: 'F',
        subscription: 'CORE',
        billingMode: 'FREE',
        prepaymentCode: null,
        accessibilityAdjustmentNeeded: true,
      };

      const saveCandidateStub = sinon.stub();

      const countries = [
        { id: 1, code: '99123', name: 'Syldavie' },
        { id: 2, code: '99100', name: 'FRANCE' },
        { id: 3, code: '99345', name: 'Botswana' },
      ];

      const screen = await render(
        <template><CandidateForm @countries={{countries}} @saveCandidate={{saveCandidateStub}} /></template>,
      );

      await fillIn(screen.getByLabelText('Prénom *'), candidateData.firstName);
      await fillIn(screen.getByLabelText('Nom de naissance *'), candidateData.lastName);
      await click(screen.getByRole('radio', { name: 'Femme' }));
      await fillIn(screen.getByLabelText('Date de naissance *'), '1985-08-23');
      await click(screen.getByLabelText('Pays de naissance *'));
      await click(
        await screen.findByRole('option', {
          name: 'FRANCE',
        }),
      );
      await click(screen.getByRole('radio', { name: 'Code INSEE' }));
      await fillIn(screen.getByLabelText('Identifiant local (numéro étudiant, matricule)'), candidateData.externalId);
      await fillIn(screen.getByLabelText('Code INSEE de naissance *'), candidateData.birthInseeCode);
      await fillIn(screen.getByLabelText('Temps majoré (%)'), candidateData.extraTimePercentage);
      await fillIn(screen.getByLabelText(/E-mail du prescripteur/), candidateData.resultRecipientEmail);
      await click(
        screen.getByRole('checkbox', {
          name: `${t('common.forms.certification-labels.accessibility-adjustment-needed')}`,
        }),
      );

      await click(screen.getByRole('radio', { name: t('common.labels.billing-mode.free') }));

      await click(
        screen.getByRole('radio', {
          name: 'Certification Pix',
          exact: false,
        }),
      );
      // when
      await click(screen.getByRole('button', { name: 'Inscrire le candidat' }));

      // then
      sinon.assert.calledOnce(saveCandidateStub);
      assert.deepEqual(saveCandidateStub.firstCall.args[0], candidateData);
    });
  });

  module('when the certification center is not SCO', function () {
    test('it shows candidate form with billing information', async function (assert) {
      // given
      const countries = [];

      // when
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      // then
      assert.dom(screen.getByRole('radio', { name: 'Gratuite' })).isVisible();
    });

    test('it should not submit the candidate when no billing mode is selected', async function (assert) {
      // given
      const saveCandidateStub = sinon.stub();

      const countries = [{ id: 1, code: '99100', name: 'FRANCE' }];

      const screen = await render(
        <template><CandidateForm @countries={{countries}} @saveCandidate={{saveCandidateStub}} /></template>,
      );

      await fillIn(screen.getByLabelText('Prénom *'), 'Lara');
      await fillIn(screen.getByLabelText('Nom de naissance *'), 'Pafromage');
      await click(screen.getByRole('radio', { name: 'Femme' }));
      await fillIn(screen.getByLabelText('Date de naissance *'), '1985-08-23');
      await click(screen.getByRole('radio', { name: 'Code INSEE' }));
      await fillIn(screen.getByLabelText('Code INSEE de naissance *'), '59386');
      await click(
        screen.getByRole('radio', {
          name: 'Certification Pix',
          exact: false,
        }),
      );
      // when
      await click(screen.getByRole('button', { name: 'Inscrire le candidat' }));

      // then
      assert.true(saveCandidateStub.notCalled);
    });

    module('when the selected billing mode is PREPAID', function () {
      test('it should display prepaid code field', async function (assert) {
        // given
        const countries = [];

        // when
        const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

        await click(screen.getByRole('radio', { name: t('common.labels.billing-mode.prepaid') }));

        // then
        assert
          .dom(screen.getByRole('textbox', { name: t('common.forms.certification-labels.prepayment-code') }))
          .isVisible();
        assert
          .dom(screen.getByLabelText(t('pages.sessions.detail.candidates.add-form.prepayment-information')))
          .isVisible();
      });
    });

    module('when the selected billing mode is NOT PREPAID', function () {
      test('it should NOT display prepaid code field', async function (assert) {
        // given
        const countries = [];

        // when
        const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

        await click(screen.getByRole('radio', { name: t('common.labels.billing-mode.paid') }));

        // then
        assert
          .dom(screen.queryByRole('textbox', { name: t('common.forms.certification-labels.prepayment-code') }))
          .doesNotExist();
        assert
          .dom(screen.queryByLabelText(t('pages.sessions.detail.candidates.add-form.prepayment-information')))
          .doesNotExist();
      });

      test('it should not submit the prepayment code entered before switching billing mode', async function (assert) {
        // given
        const saveCandidateStub = sinon.stub();

        const countries = [{ id: 1, code: '99100', name: 'FRANCE' }];

        const screen = await render(
          <template><CandidateForm @countries={{countries}} @saveCandidate={{saveCandidateStub}} /></template>,
        );

        await fillIn(screen.getByLabelText('Prénom *'), 'Lara');
        await fillIn(screen.getByLabelText('Nom de naissance *'), 'Pafromage');
        await click(screen.getByRole('radio', { name: 'Femme' }));
        await fillIn(screen.getByLabelText('Date de naissance *'), '1985-08-23');
        await click(screen.getByRole('radio', { name: 'Code INSEE' }));
        await fillIn(screen.getByLabelText('Code INSEE de naissance *'), '59386');
        await click(
          screen.getByRole('radio', {
            name: 'Certification Pix',
            exact: false,
          }),
        );

        await click(screen.getByRole('radio', { name: t('common.labels.billing-mode.prepaid') }));
        await fillIn(
          screen.getByRole('textbox', { name: t('common.forms.certification-labels.prepayment-code') }),
          '12345',
        );

        await click(screen.getByRole('radio', { name: t('common.labels.billing-mode.free') }));

        // when
        await click(screen.getByRole('button', { name: 'Inscrire le candidat' }));

        // then
        sinon.assert.calledOnce(saveCandidateStub);
        assert.strictEqual(saveCandidateStub.firstCall.args[0].billingMode, 'FREE');
        assert.strictEqual(saveCandidateStub.firstCall.args[0].prepaymentCode, null);
      });
    });
  });

  module('when the certification center is SCO', function (hooks) {
    hooks.beforeEach(function () {
      this.owner.lookup('service:current-user').currentAllowedCertificationCenterAccess.type = 'SCO';
    });

    test('it does not show billing information', async function (assert) {
      // given
      const countries = [];

      // when
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      // then
      assert
        .dom(screen.queryByRole('button', { name: `${t('common.forms.certification-labels.pricing')} *` }))
        .doesNotExist();
      assert
        .dom(screen.queryByRole('textbox', { name: t('common.forms.certification-labels.prepayment-code') }))
        .doesNotExist();
    });

    test('it should submit a candidate without any billing information', async function (assert) {
      // given
      const candidateData = {
        firstName: 'Lara',
        lastName: 'Pafromage',
        birthdate: '1985-08-23',
        birthCity: null,
        birthCountry: 'FRANCE',
        birthInseeCode: '59386',
        birthPostalCode: null,
        resultRecipientEmail: null,
        externalId: null,
        extraTimePercentage: null,
        sex: 'F',
        subscription: 'CORE',
        accessibilityAdjustmentNeeded: false,
        billingMode: null,
        prepaymentCode: null,
      };

      const saveCandidateStub = sinon.stub();

      const countries = [{ id: 1, code: '99100', name: 'FRANCE' }];

      const screen = await render(
        <template><CandidateForm @countries={{countries}} @saveCandidate={{saveCandidateStub}} /></template>,
      );

      await fillIn(screen.getByLabelText('Prénom *'), candidateData.firstName);
      await fillIn(screen.getByLabelText('Nom de naissance *'), candidateData.lastName);
      await click(screen.getByRole('radio', { name: 'Femme' }));
      await fillIn(screen.getByLabelText('Date de naissance *'), candidateData.birthdate);
      await click(screen.getByLabelText('Pays de naissance *'));
      await click(
        await screen.findByRole('option', {
          name: 'FRANCE',
        }),
      );
      await click(screen.getByRole('radio', { name: 'Code INSEE' }));
      await fillIn(screen.getByLabelText('Code INSEE de naissance *'), candidateData.birthInseeCode);
      await click(
        screen.getByRole('radio', {
          name: 'Certification Pix',
          exact: false,
        }),
      );

      // when
      await click(screen.getByRole('button', { name: 'Inscrire le candidat' }));

      // then
      sinon.assert.calledOnce(saveCandidateStub);
      assert.deepEqual(saveCandidateStub.firstCall.args[0], candidateData);
    });
  });

  test('it shows a countries list with France selected as default', async function (assert) {
    // given
    const countries = [
      { id: '1', code: '99123', name: 'Syldavie' },
      { id: '2', code: '99100', name: 'FRANCE' },
      { id: '3', code: '99345', name: 'Botswana' },
    ];

    // when
    const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

    // then
    assert.dom(screen.getByRole('button', { name: 'Pays de naissance *' })).includesText('FRANCE');
  });

  module('when the France country name is not in uppercase', function () {
    test('it selects France by default and shows the INSEE code field', async function (assert) {
      // given
      const countries = [
        { id: '1', code: '99123', name: 'Syldavie' },
        { id: '2', code: '99100', name: 'France' },
      ];

      // when
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      // then
      assert.dom(screen.getByRole('button', { name: 'Pays de naissance *' })).includesText('France');
      assert.dom(screen.getByRole('radio', { name: 'Code INSEE' })).exists();
      assert.dom(screen.getByRole('radio', { name: 'Code postal' })).exists();
      assert.dom(screen.getByLabelText('Code INSEE de naissance *')).isVisible();
    });

    test('it shows the INSEE code field when France is selected back', async function (assert) {
      // given
      const countries = [
        { id: '1', code: '99123', name: 'Syldavie' },
        { id: '2', code: '99100', name: 'France' },
      ];
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);
      await click(screen.getByRole('button', { name: 'Pays de naissance *' }));
      await click(await screen.findByRole('option', { name: 'Syldavie' }));

      // when
      await click(screen.getByRole('button', { name: 'Pays de naissance *' }));
      await click(await screen.findByRole('option', { name: 'France' }));

      // then
      assert.dom(screen.getByLabelText('Code INSEE de naissance *')).isVisible();
      assert.dom(screen.queryByLabelText('Commune de naissance *')).doesNotExist();
    });
  });

  test('it shows a link to return to the candidates list', async function (assert) {
    // given
    const countries = [];

    // when
    const screen = await render(<template><CandidateForm @sessionId='123' @countries={{countries}} /></template>);

    // then
    assert
      .dom(screen.getByRole('link', { name: t('common.actions.cancel') }))
      .hasAttribute('href', '/sessions/123/candidats');
  });

  module('when a foreign country is selected', function () {
    test('it shows city field and hides insee code and postal code fields', async function (assert) {
      // given
      const countries = [{ code: '99123', name: 'Borduristan' }];

      // when
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      await click(screen.getByRole('button', { name: 'Pays de naissance *' }));

      await screen.findByRole('listbox');

      await click(
        await screen.findByRole('option', {
          name: 'Borduristan',
        }),
      );

      // then
      assert.dom(screen.queryByLabelText('Code INSEE de naissance *')).isNotVisible();
      assert.dom(screen.queryByLabelText('Code postal de naissance *')).isNotVisible();
      assert.dom(screen.getByLabelText('Commune de naissance *')).isVisible();
    });

    test('it should clear the birth city when another foreign country is selected', async function (assert) {
      // given
      const countries = [
        { code: '99123', name: 'Borduristan' },
        { code: '99345', name: 'Syldavie' },
      ];

      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      await click(screen.getByRole('button', { name: 'Pays de naissance *' }));
      await click(await screen.findByRole('option', { name: 'Borduristan' }));
      await fillIn(screen.getByLabelText('Commune de naissance *'), 'Bordurie-Ville');

      // when
      await click(screen.getByRole('button', { name: 'Pays de naissance *' }));
      await click(await screen.findByRole('option', { name: 'Syldavie' }));

      // then
      assert.dom(screen.getByLabelText('Commune de naissance *')).hasValue('');
    });

    test('it should clear the birth city entered along a french postal code', async function (assert) {
      // given
      const countries = [{ code: '99123', name: 'Borduristan' }];

      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      await click(screen.getByRole('radio', { name: 'Code postal' }));
      await fillIn(screen.getByLabelText('Commune de naissance *'), 'Lille');

      // when
      await click(screen.getByRole('button', { name: 'Pays de naissance *' }));
      await click(await screen.findByRole('option', { name: 'Borduristan' }));

      // then
      assert.dom(screen.getByLabelText('Commune de naissance *')).hasValue('');
    });
  });

  module('when the insee code option is selected', function () {
    test('it shows insee code field and hides postal code and city fields', async function (assert) {
      // given
      const countries = [{ code: '99123', name: 'Borduristan' }];

      // when
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      await click(screen.getByRole('radio', { name: 'Code INSEE' }));

      // then
      assert.dom(screen.getByLabelText('Code INSEE de naissance *')).isVisible();
      assert.dom(screen.queryByLabelText('Code postal de naissance *')).isNotVisible();
      assert.dom(screen.queryByLabelText('Commune de naissance *')).isNotVisible();
    });
  });

  module('when the postal code option is selected', function () {
    test('it shows postal code and city fields and hides insee code field', async function (assert) {
      // given
      const countries = [{ code: '99123', name: 'Borduristan' }];

      // when
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      await click(screen.getByRole('radio', { name: 'Code postal' }));

      // then
      assert.dom(screen.queryByLabelText('Code INSEE de naissance *')).isNotVisible();
      assert.dom(screen.queryByLabelText('Code postal de naissance *')).isVisible();
      assert.dom(screen.getByLabelText('Commune de naissance *')).isVisible();
    });
  });

  module('when a candidate is given (edition mode)', function () {
    test('it should display conditionnal traduction', async function (assert) {
      // given
      const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
      const candidate = {
        firstName: 'Lara',
        lastName: 'Pafromage',
        birthdate: '1985-08-23',
        birthCountry: 'FRANCE',
        birthPostalCode: '59000',
        birthCity: 'Lille',
        sex: 'M',
        externalId: '11AA2233',
        extraTimePercentage: 0.2,
        resultRecipientEmail: 'eddy.thaurial@example.com',
        subscription: 'DROIT',
        accessibilityAdjustmentNeeded: true,
        billingMode: 'PAID',
      };

      // when
      const screen = await render(
        <template><CandidateForm @countries={{countries}} @candidate={{candidate}} /></template>,
      );

      // then
      assert.dom(screen.getByRole('heading', { name: "Modification d'un candidat" })).exists();
      assert.dom(screen.getByRole('button', { name: 'Modifier' })).exists();
    });
    test('it prefills the form with the candidate information', async function (assert) {
      // given
      const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
      const candidate = {
        firstName: 'Lara',
        lastName: 'Pafromage',
        birthdate: '1985-08-23',
        birthCountry: 'FRANCE',
        birthPostalCode: '59000',
        birthCity: 'Lille',
        sex: 'M',
        externalId: '11AA2233',
        extraTimePercentage: 0.2,
        resultRecipientEmail: 'eddy.thaurial@example.com',
        subscription: 'DROIT',
        accessibilityAdjustmentNeeded: true,
        billingMode: 'PAID',
      };

      // when
      const screen = await render(
        <template><CandidateForm @countries={{countries}} @candidate={{candidate}} /></template>,
      );

      // then
      assert.dom(screen.getByRole('textbox', { name: 'Prénom *' })).hasValue('Lara');
      assert.dom(screen.getByRole('textbox', { name: 'Nom de naissance *' })).hasValue('Pafromage');
      assert.dom(screen.getByRole('radio', { name: 'Homme' })).isChecked();
      assert.dom(screen.getByLabelText('Date de naissance *')).hasValue('1985-08-23');
      assert.dom(screen.getByRole('button', { name: 'Pays de naissance *' })).includesText('FRANCE');
      assert.dom(screen.getByRole('radio', { name: 'Code postal' })).isChecked();
      assert.dom(screen.getByLabelText('Code postal de naissance *')).hasValue('59000');
      assert.dom(screen.getByLabelText('Commune de naissance *')).hasValue('Lille');
      assert.dom(screen.getByLabelText('Identifiant local (numéro étudiant, matricule)')).hasValue('11AA2233');
      assert.dom(screen.getByLabelText('Temps majoré (%)')).hasValue('20');
      assert.dom(screen.getByLabelText(/E-mail du prescripteur/)).hasValue('eddy.thaurial@example.com');
      assert.dom(screen.getByRole('radio', { name: t('common.labels.billing-mode.paid') })).isChecked();
      assert.dom(screen.getByRole('radio', { name: 'Pix+ Droit', exact: false })).isChecked();
      assert.dom(screen.getByRole('button', { name: t('common.actions.update') })).exists();
      assert.dom(screen.queryByRole('button', { name: 'Inscrire le candidat' })).doesNotExist();
    });

    test('it submits the updated candidate information', async function (assert) {
      // given
      const saveCandidateStub = sinon.stub();
      const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
      const candidate = {
        firstName: 'Lara',
        lastName: 'Pafromage',
        birthdate: '1985-08-23',
        birthCountry: 'FRANCE',
        birthInseeCode: '59386',
        sex: 'F',
        subscription: 'CORE',
        accessibilityAdjustmentNeeded: true,
        billingMode: 'FREE',
      };

      const screen = await render(
        <template>
          <CandidateForm @countries={{countries}} @candidate={{candidate}} @saveCandidate={{saveCandidateStub}} />
        </template>,
      );

      // when
      await fillIn(screen.getByLabelText('Prénom *'), 'Laura');
      await click(
        screen.getByRole('checkbox', {
          name: t('common.forms.certification-labels.accessibility-adjustment-needed'),
        }),
      );
      await click(screen.getByRole('button', { name: t('common.actions.update') }));

      // then
      sinon.assert.calledOnce(saveCandidateStub);
      const submittedData = saveCandidateStub.firstCall.args[0];
      assert.strictEqual(submittedData.firstName, 'Laura');
      assert.strictEqual(submittedData.lastName, 'Pafromage');
      assert.strictEqual(submittedData.birthInseeCode, '59386');
      assert.false(submittedData.accessibilityAdjustmentNeeded);
    });
  });

  module('accessibility adjustment', function () {
    const ACCESSIBILITY_CHECKBOX_NAME = 'common.forms.certification-labels.accessibility-adjustment-needed';

    test('it shows the accessibility adjustment option for a CORE candidate', async function (assert) {
      // given
      stubFeatureTogglesService(this.owner, { isPixPlusCandidateA11yEnabled: false });
      const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
      const candidate = { firstName: 'Lara', subscription: 'CORE', accessibilityAdjustmentNeeded: true };

      // when
      const screen = await render(
        <template><CandidateForm @countries={{countries}} @candidate={{candidate}} /></template>,
      );

      // then
      assert.dom(screen.getByRole('checkbox', { name: t(ACCESSIBILITY_CHECKBOX_NAME) })).isChecked();
    });

    module('when Pix+ candidate accessibility adjustment is disabled', function () {
      test('it hides the accessibility adjustment option for a Pix+ candidate', async function (assert) {
        // given
        stubFeatureTogglesService(this.owner, { isPixPlusCandidateA11yEnabled: false });
        const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
        const candidate = { firstName: 'Lara', subscription: 'DROIT', accessibilityAdjustmentNeeded: false };

        // when
        const screen = await render(
          <template><CandidateForm @countries={{countries}} @candidate={{candidate}} /></template>,
        );

        // then
        assert.dom(screen.queryByRole('checkbox', { name: t(ACCESSIBILITY_CHECKBOX_NAME) })).doesNotExist();
        assert.dom(screen.getByRole('radio', { name: 'Pix+ Droit', exact: false })).isChecked();
      });

      test('it unchecks and hides the accessibility adjustment option when a Pix+ subscription is selected', async function (assert) {
        // given
        stubFeatureTogglesService(this.owner, { isPixPlusCandidateA11yEnabled: false });
        const saveCandidateStub = sinon.stub();
        const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
        const candidate = {
          firstName: 'Lara',
          lastName: 'Pafromage',
          birthdate: '1985-08-23',
          birthCountry: 'FRANCE',
          birthInseeCode: '59386',
          sex: 'F',
          subscription: 'CORE',
          accessibilityAdjustmentNeeded: true,
          billingMode: 'FREE',
        };

        const screen = await render(
          <template>
            <CandidateForm @countries={{countries}} @candidate={{candidate}} @saveCandidate={{saveCandidateStub}} />
          </template>,
        );

        // when
        await click(screen.getByRole('radio', { name: 'Pix+ Droit', exact: false }));
        await click(screen.getByRole('button', { name: t('common.actions.update') }));

        // then
        assert.dom(screen.queryByRole('checkbox', { name: t(ACCESSIBILITY_CHECKBOX_NAME) })).doesNotExist();
        const submittedData = saveCandidateStub.firstCall.args[0];
        assert.strictEqual(submittedData.subscription, 'DROIT');
        assert.false(submittedData.accessibilityAdjustmentNeeded);
      });
      test('it submits no accessibility adjustment for a Pix+ candidate already registered with one', async function (assert) {
        // given
        stubFeatureTogglesService(this.owner, { isPixPlusCandidateA11yEnabled: false });
        const saveCandidateStub = sinon.stub();
        const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
        const candidate = {
          firstName: 'Lara',
          lastName: 'Pafromage',
          birthdate: '1985-08-23',
          birthCountry: 'FRANCE',
          birthInseeCode: '59386',
          sex: 'F',
          subscription: 'DROIT',
          accessibilityAdjustmentNeeded: true,
          billingMode: 'FREE',
        };

        const screen = await render(
          <template>
            <CandidateForm @countries={{countries}} @candidate={{candidate}} @saveCandidate={{saveCandidateStub}} />
          </template>,
        );

        // when
        await click(screen.getByRole('button', { name: t('common.actions.update') }));

        // then
        const submittedData = saveCandidateStub.firstCall.args[0];
        assert.strictEqual(submittedData.subscription, 'DROIT');
        assert.false(submittedData.accessibilityAdjustmentNeeded);
      });
    });

    module('when Pix+ candidate accessibility adjustment is enabled', function () {
      test('it shows the accessibility adjustment option for a Pix+ candidate', async function (assert) {
        // given
        stubFeatureTogglesService(this.owner, { isPixPlusCandidateA11yEnabled: true });
        const countries = [{ id: '1', code: '99100', name: 'FRANCE' }];
        const candidate = { firstName: 'Lara', subscription: 'DROIT', accessibilityAdjustmentNeeded: true };

        // when
        const screen = await render(
          <template><CandidateForm @countries={{countries}} @candidate={{candidate}} /></template>,
        );

        // then
        assert.dom(screen.getByRole('checkbox', { name: t(ACCESSIBILITY_CHECKBOX_NAME) })).isChecked();
      });
    });
  });

  module('when center is allowed access to complementary certifications', function () {
    test('it display complementary certification options', async function (assert) {
      // given
      const countries = [{ code: '99123', name: 'Borduristan' }];

      // when
      const screen = await render(<template><CandidateForm @countries={{countries}} /></template>);

      // then
      assert.dom(screen.getByRole('radio', { name: 'Pix+ Droit', exact: false })).exists();
      assert.dom(screen.getByRole('radio', { name: 'Pix+ Professionnels de Santé', exact: false })).exists();
      assert.dom(screen.getByRole('radio', { name: 'Certification Pix', exact: false })).exists();
    });
  });
});
