import { render } from '@1024pix/ember-testing-library';
import { click, fillIn } from '@ember/test-helpers';
import CertificationJoiner from 'mon-pix/components/certification-joiner';
import { t } from 'mon-pix/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../helpers/setup-intl-rendering';

module('Integration | Component | certification-joiner', function (hooks) {
  setupIntlRenderingTest(hooks);

  module('submit', function (hooks) {
    let transitionToStub;

    hooks.beforeEach(function () {
      const router = this.owner.lookup('service:router');
      transitionToStub = sinon.stub(router, 'transitionTo');
    });

    test('should create certificate candidate with trimmed first and last name', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      sinon.assert.calledWith(createRecordMock, 'certification-candidate', {
        sessionId: '123456',
        birthdate: '2000-01-02',
        firstName: 'Robert',
        lastName: 'de Pix',
      });
      assert.ok(true);
    });

    test('should create certificate candidate with padded numbers in birthday', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      sinon.assert.calledWith(createRecordMock, 'certification-candidate', {
        sessionId: '123456',
        birthdate: '2000-01-02',
        firstName: 'Robert',
        lastName: 'de Pix',
      });
      assert.ok(true);
    });

    test('should call the stepChange action when certification candidate creation is successful', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const createRecordMock = sinon.mock();
      createRecordMock.returns({
        save: function () {},
        id: '112233',
      });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      sinon.assert.calledWith(transitionToStub, 'authenticated.certifications.start', '112233');
      assert.ok(true);
    });

    test('should display an error message if user has a language not supported by v3 certification', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub();
      saveStub
        .withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } })
        .throws({ errors: [{ code: 'LANGUAGE_NOT_SUPPORTED', meta: { languageCode: 'nl' } }] });
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      assert.ok(
        screen.getByText(
          "La certification Pix n'est pas encore disponible en Néerlandais. Les langues disponibles actuellement pour passer la certification sont : Anglais, Français.",
          { exact: false },
        ),
      );
    });

    test('should display an error message on student mismatch error', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub();
      saveStub.withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } }).throws({
        errors: [
          {
            detail: 'Some message',
            code: 'MATCHING_RECONCILED_STUDENT_NOT_FOUND',
          },
        ],
      });
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      assert.ok(
        screen.getByText(
          "Vous utilisez actuellement un compte qui n'est pas lié à votre établissement. Connectez vous au compte avec lequel vous avez effectué vos parcours ou demandez de l'aide au surveillant.",
        ),
      );
      assert.ok(screen.getByText("Comment trouver le compte lié à l'établissement ?"));
    });

    test('should display an error message on account mismatch error', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub();
      saveStub.withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } }).throws({
        errors: [
          {
            status: '409',
            code: 'UNEXPECTED_USER_ACCOUNT',
          },
        ],
      });
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      assert.ok(
        screen.getByText(
          'Les informations saisies correspondent à un(e) candidat(e) inscrit(e) à la session et déjà connecté(e) avec un autre compte. Vérifiez que vous êtes connecté(e) au compte qui a démarré la certification.',
        ),
      );
    });

    test('should display an error message when the account is already linked to another candidate of the session', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub();
      saveStub.withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } }).throws({
        errors: [
          {
            status: '403',
            code: 'USER_ALREADY_LINKED_TO_CANDIDATE_IN_SESSION',
          },
        ],
      });
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      assert.ok(
        screen.getByText(
          "Le compte avec lequel vous êtes connecté(e) est déjà rattaché à un(e) autre candidat(e) de cette session. Vérifiez que vous êtes connecté(e) à votre propre compte Pix ou demandez de l'aide au surveillant.",
        ),
      );
    });

    test('should display an error message on candidate not found', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub();
      saveStub
        .withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } })
        .throws({ errors: [{ detail: 'blublabli' }] });
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      assert.ok(screen.getByText(t('pages.certification-joiner.error-messages.generic.disclaimer')));
      assert.ok(screen.getByText(t('pages.certification-joiner.error-messages.generic.check-session-number')));
      assert.ok(screen.getByText(t('pages.certification-joiner.error-messages.generic.check-personal-info')));
    });

    test('should display an error message when session has expired', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub();
      saveStub
        .withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } })
        .throws({ errors: [{ status: '409', code: 'SESSION_EXPIRED_ERROR' }] });

      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      assert.ok(screen.getByText(t('pages.certification-joiner.error-messages.session-not-joinable')));
    });

    test('should display an error message on session not accessible', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub();
      saveStub
        .withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } })
        .throws({ errors: [{ status: '412' }] });
      const createRecordMock = sinon.mock();
      createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
      store.createRecord = createRecordMock;

      // when
      await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

      // then
      assert.ok(screen.getByText("La session que vous tentez de rejoindre n'est plus accessible."));
    });

    module('when candidate has already been linked to another user in the session', function () {
      test('should display an error message', async function (assert) {
        // given
        const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

        await _fillInputsToJoinSession({ screen, t });

        const store = this.owner.lookup('service:store');
        const saveStub = sinon.stub();
        saveStub
          .withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } })
          .throws({ errors: [{ status: '404' }] });
        const createRecordMock = sinon.mock();
        createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
        store.createRecord = createRecordMock;

        // when
        await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

        // then
        assert.ok(screen.getByText(t('pages.certification-joiner.error-messages.generic.disclaimer')));
        assert.ok(screen.getByText(t('pages.certification-joiner.error-messages.generic.check-session-number')));
        assert.ok(screen.getByText(t('pages.certification-joiner.error-messages.generic.check-personal-info')));
      });
    });

    module('when certification center has no habilitation to hold the session', function () {
      test('should display an error message', async function (assert) {
        // given
        const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

        await _fillInputsToJoinSession({ screen, t });

        const store = this.owner.lookup('service:store');
        const saveStub = sinon.stub();
        saveStub
          .withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } })
          .throws({ errors: [{ status: '403', code: 'CENTER_HABILITATION_ERROR', meta: { framework: 'DROIT' } }] });
        const createRecordMock = sinon.mock();
        createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
        store.createRecord = createRecordMock;

        // when
        await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

        // then
        assert.ok(screen.getByText('Vous êtes inscrit à la certification Pix+ Droit.', { exact: false }));
      });
    });

    test('should not call save again if form is already being submitted', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      await _fillInputsToJoinSession({ screen, t });

      const store = this.owner.lookup('service:store');
      const saveStub = sinon.stub().returns(new Promise(() => {}));
      const createRecordMock = sinon.stub().returns({ save: saveStub });
      store.createRecord = createRecordMock;

      const submitButton = screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') });

      // when
      await click(submitButton);
      await click(submitButton);

      // then
      assert.strictEqual(saveStub.callCount, 1);
    });

    module('when candidate has a complementary subscription and is on wrong domain', function () {
      test('should display an error message', async function (assert) {
        // given
        const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

        await _fillInputsToJoinSession({ screen, t });

        const store = this.owner.lookup('service:store');
        const saveStub = sinon.stub();
        saveStub
          .withArgs({ adapterOptions: { joinSession: true, sessionId: '123456' } })
          .throws({ errors: [{ status: '403', code: 'WRONG_PIX_PLUS_CANDIDATE_DOMAIN' }] });
        const createRecordMock = sinon.mock();
        createRecordMock.returns({ save: saveStub, deleteRecord: function () {} });
        store.createRecord = createRecordMock;

        // when
        await click(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }));

        // then
        assert.ok(screen.getByText("Les certifications Pix+ n'étant disponibles qu'en français", { exact: false }));
      });
    });
  });

  test('should display hint on session number input', async function (assert) {
    // given & when
    const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

    // then
    assert.ok(screen.getByText(t('pages.certification-joiner.form.fields.session-number-information')));
  });

  test('should have inputs mandatory', async function (assert) {
    // given & when
    const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

    // then
    assert
      .dom(
        screen.getByRole('spinbutton', {
          name: 'Numéro de session Communiqué uniquement par le surveillant en début de session',
        }),
      )
      .isRequired();
    assert
      .dom(screen.getByRole('textbox', { name: t('pages.certification-joiner.form.fields.first-name') }))
      .isRequired();
    assert
      .dom(screen.getByRole('textbox', { name: t('pages.certification-joiner.form.fields.birth-name') }))
      .isRequired();
    assert
      .dom(
        screen.getByRole('spinbutton', {
          name: t('pages.certification-joiner.form.fields.birth-day'),
        }),
      )
      .isRequired();
    assert
      .dom(
        screen.getByRole('spinbutton', {
          name: `${t('pages.certification-joiner.form.fields.birth-month')}`,
        }),
      )
      .isRequired();
    assert
      .dom(
        screen.getByRole('spinbutton', {
          name: `${t('pages.certification-joiner.form.fields.birth-year')}`,
        }),
      )
      .isRequired();
  });

  module('submit button', function () {
    test('should be enabled when all fields are filled', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);

      // when
      await _fillInputsToJoinSession({ screen, t });

      // then
      assert.notOk(
        screen
          .getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') })
          .getAttribute('aria-disabled'),
      );
    });

    test('should be disabled when a field is missing', async function (assert) {
      // given
      const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);
      await _fillInputsToJoinSession({ screen, t });

      // when
      await fillIn(
        screen.getByRole('spinbutton', { name: t('pages.certification-joiner.form.fields.birth-year') }),
        '',
      );

      // then
      assert
        .dom(screen.getByRole('button', { name: t('pages.certification-joiner.form.actions.submit') }))
        .hasAttribute('aria-disabled', 'true');
    });
  });

  module('when filling form', function () {
    module('should not allow filling letters in birth date', function () {
      test('day', async function (assert) {
        // given
        const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);
        const birthDayInput = screen.getByRole('spinbutton', {
          name: t('pages.certification-joiner.form.fields.birth-day'),
        });

        // when
        await fillIn(birthDayInput, 'aa');

        // then
        assert.notOk(birthDayInput.value.includes('aa'));
      });

      test('month', async function (assert) {
        // given
        const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);
        const birthMonthInput = screen.getByRole('spinbutton', {
          name: t('pages.certification-joiner.form.fields.birth-month'),
        });

        // when
        await fillIn(birthMonthInput, 'aa');

        // then
        assert.notOk(birthMonthInput.value.includes('aa'));
      });

      test('year', async function (assert) {
        // given
        const screen = await render(<template><CertificationJoiner @showModal={{true}} /></template>);
        const birthYearInput = screen.getByRole('spinbutton', {
          name: t('pages.certification-joiner.form.fields.birth-year'),
        });

        // when
        await fillIn(birthYearInput, 'aa');

        // then
        assert.notOk(birthYearInput.value.includes('aa'));
      });
    });
  });

  async function _fillInputsToJoinSession({ sessionId = '123456', screen, t }) {
    await fillIn(
      screen.getByRole('spinbutton', {
        name: 'Numéro de session Communiqué uniquement par le surveillant en début de session',
      }),
      sessionId,
    );
    await fillIn(
      screen.getByRole('textbox', { name: t('pages.certification-joiner.form.fields.first-name') }),
      'Robert' + '  ',
    );
    await fillIn(
      screen.getByRole('textbox', { name: t('pages.certification-joiner.form.fields.birth-name') }),
      '  ' + 'de Pix',
    );
    await fillIn(
      screen.getByRole('spinbutton', {
        name: t('pages.certification-joiner.form.fields.birth-day'),
      }),
      '02',
    );
    await fillIn(
      screen.getByRole('spinbutton', { name: t('pages.certification-joiner.form.fields.birth-month') }),
      '01',
    );
    await fillIn(
      screen.getByRole('spinbutton', { name: t('pages.certification-joiner.form.fields.birth-year') }),
      '2000',
    );
  }
});
