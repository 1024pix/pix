import { clickByName, render } from '@1024pix/ember-testing-library';
import Details from 'pix-admin/components/combined-course-blueprints/details';
import { t } from 'pix-admin/tests/helpers/setup-intl';
import setupIntlRenderingTest from 'pix-admin/tests/helpers/setup-intl-rendering';
import { module, test } from 'qunit';

module('Integration | Component | CombinedCourseBlueprints::Details', function (hooks) {
  setupIntlRenderingTest(hooks);

  hooks.beforeEach(function () {
    const currentUser = this.owner.lookup('service:current-user');
    currentUser.adminMember = { userId: 456, isSuperAdmin: true };
  });

  test('it should display details for a combined course blueprint', async function (assert) {
    // given
    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      description: 'Mon super parcours apprenant',
      illustration: 'http://pix.fr/mon-illu.png',
      attestationLabel: '6ème',
      surveyLink: 'http://pix-survey-test.fr',
      rewardRequirementsDescription: 'Il faut obtenir tel niveau sur tel sujet',
      content: [
        { type: 'module', value: 'eeeb4951-6f38-4467-a4ba-0c85ed71321a', shortId: 'abc-123' },
        { type: 'campaign', value: 123 },
      ],
    };

    // when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    // then
    assert.ok(screen.getByText('123'));
    assert.ok(screen.getByRole('heading', { name: 'Modèle de parcours apprenant' }));
    assert.ok(screen.getByText('Parcours apprenant'));
    assert.ok(screen.getByText('25/12/2025'));
    assert.ok(screen.getByText('6ème'));
    assert.ok(screen.getByText('http://pix-survey-test.fr'));
    assert.ok(screen.getByText('Mon super parcours apprenant'));
    assert.ok(screen.getByText('Module - abc-123', { exact: false }));
    assert.ok(screen.getByText('Profil cible - 123', { exact: false }));
    assert.ok(screen.getByRole('link', { name: t('components.combined-course-blueprints.list.downloadButton') }));
    assert.dom(screen.queryByRole('link', { name: t('common.actions.edit') }));
    assert.ok(screen.getByText('Il faut obtenir tel niveau sur tel sujet'));
  });

  test('it should not display survey link if not available', async function (assert) {
    // given
    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
    };

    // when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    // then
    assert.ok(screen.getByText(t('components.combined-course-blueprints.survey-link.not-provided')));
  });

  test('it should display edit button when user has metier role', async function (assert) {
    // given
    const currentUser = this.owner.lookup('service:current-user');
    currentUser.adminMember = { userId: 456, isMetier: true };
    const combinedCourseBlueprint = { id: 123, internalName: 'Modèle de parcours apprenant' };

    // when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    // then
    assert.dom(screen.getByRole('link', { name: t('common.actions.edit') })).exists();
  });

  test('it should not display edit button when user is neither super admin nor metier', async function (assert) {
    // given
    const currentUser = this.owner.lookup('service:current-user');
    currentUser.adminMember = { userId: 456, isSuperAdmin: false };

    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
    };

    // when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    // then
    assert.dom(screen.queryByRole('link', { name: t('common.actions.edit') })).doesNotExist();
  });

  test('should hide description, illustration, reward requirements if not provided', async function (assert) {
    // given
    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      content: [
        { type: 'module', value: 'abc-123' },
        { type: 'campaign', value: 123 },
      ],
    };
    // when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    assert.notOk(screen.queryByText(t('components.combined-course-blueprints.labels.description')));
    assert.notOk(screen.queryByText(t('components.combined-course-blueprints.labels.illustration')));
    assert.notOk(screen.queryByText(t('components.combined-course-blueprints.labels.reward-requirements.description')));
  });

  test('should display reward requirements if provided', async function (assert) {
    //given
    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      content: [],
      rewardRequirements: [
        {
          name: 'requirements group name',
          cappedTubesThreshold: 50,
          areas: [
            {
              title: 'Area Test Title',
            },
          ],
        },
      ],
    };

    //when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    //then
    assert.ok(await screen.queryByText(t('components.combined-course-blueprints.reward-requirements.title')));
    assert.ok(await screen.queryByText('requirements group name'));
    const expectedThreshold = t('components.combined-course-blueprints.reward-requirements.threshold') + ': 50%';
    assert.ok(await screen.queryByText(expectedThreshold));
    assert.ok(await screen.queryByText('Area Test Title'));
  });

  test('should display every competence of a reward requirement on expand all', async function (assert) {
    //given
    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      content: [],
      rewardRequirements: [
        {
          name: 'requirements group name',
          cappedTubesThreshold: 50,
          areas: [
            {
              title: 'Area Test Title',
              competences: [{ name: 'Competence Test Name', thematics: [] }],
            },
          ],
        },
      ],
    };
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);
    assert.dom(screen.queryByText('Competence Test Name')).doesNotExist();

    //when
    await clickByName(t('components.expandable-accordions.expand-all'));

    //then
    assert.dom(screen.getByText('Competence Test Name')).isVisible();
  });

  test('should display default reward requirements group name if not provided', async function (assert) {
    //given
    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      content: [],
      rewardRequirements: [
        {
          cappedTubesThreshold: 50,
          areas: [{ title: 'Area Test Title' }],
        },
      ],
    };

    //when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    //then
    const expectedGroupName =
      t('components.combined-course-blueprints.reward-requirements.requirements-group-name') + ' 1';
    assert.ok(await screen.queryByText(expectedGroupName));
  });

  test('should not display reward requirements if not provided', async function (assert) {
    //given
    const combinedCourseBlueprint = {
      id: 123,
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      content: [],
      rewardRequirements: [],
    };

    //when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    //then
    assert.notOk(screen.queryByText(t('components.combined-course-blueprints.reward-requirements.title')));
  });

  test('should display durationSpan if provided', async function (assert) {
    //given
    const store = this.owner.lookup('service:store');
    const combinedCourseBlueprint = store.createRecord('combined-course-blueprint', {
      id: '123',
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      content: [],
      durationSpan: 'short',
    });

    //when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    //then
    assert.ok(await screen.queryByText(t('components.combined-course-blueprints.labels.duration-span')));
    assert.ok(
      await screen.queryByText(t('components.combined-course-blueprints.combined-course-duration.options.short')),
    );
  });

  test('should not display durationSpan if not provided', async function (assert) {
    //given
    const store = this.owner.lookup('service:store');
    const combinedCourseBlueprint = store.createRecord('combined-course-blueprint', {
      id: '123',
      internalName: 'Modèle de parcours apprenant',
      createdAt: new Date('2025-12-25'),
      name: 'Parcours apprenant',
      content: [],
    });

    //when
    const screen = await render(<template><Details @model={{combinedCourseBlueprint}} /></template>);

    //then
    assert.notOk(await screen.queryByText(t('components.combined-course-blueprints.labels.duration-span')));
  });
});
