import { render, within } from '@1024pix/ember-testing-library';
import CourseCard from 'pix-orga/components/catalogue/course-card';
import { t } from 'pix-orga/tests/helpers/setup-intl';
import { module, test } from 'qunit';
import sinon from 'sinon';

import setupIntlRenderingTest from '../../../helpers/setup-intl-rendering';

module('Integration | Component | Catalogue::CourseCard', function (hooks) {
  setupIntlRenderingTest(hooks);

  const selectCourse = sinon.stub();

  test('it shows the course name as a heading', async function (assert) {
    const store = this.owner.lookup('service:store');
    const course = store.createRecord('course', { name: 'Ma super formation', type: 'targetProfile', nbTubes: 5 });

    const screen = await render(
      <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
    );
    const card = await screen.getByRole('article');

    assert.dom(within(card).getByRole('heading', { name: 'Ma super formation' })).exists();
  });

  test('it does not show anchor link if selectCourse is not defined', async function (assert) {
    const store = this.owner.lookup('service:store');
    const course = store.createRecord('course', { name: 'Ma super formation', type: 'targetProfile', nbTubes: 5 });

    const screen = await render(<template><CourseCard @course={{course}} @type="all" /></template>);
    const card = await screen.getByRole('article');

    assert.notOk(
      within(card).queryByRole('link', { name: t('pages.catalogue.modal.open-modal', { name: course.name }) }),
    );
  });

  module('for a "targetProfile" type course', function () {
    test('it shows the "Parcours d\'évaluation" type tag', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', { name: 'Ma formation', type: 'targetProfile', nbTubes: 3 });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );
      const card = await screen.getByRole('article');

      assert.dom(await within(card).findByText(t('pages.catalogue.card.tag.target-profile'))).exists();
    });

    test('it shows the number of tubes', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', { name: 'Ma formation', type: 'targetProfile', nbTubes: 3 });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );

      assert.dom(screen.getByText(t('pages.catalogue.card.tubes-count', { count: 3 }))).exists();
    });

    test('it should have a link to open modal with the correct targetProfileId', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', {
        id: 'targetProfile-1',
        sourceId: '1',
        name: 'Ma super formation',
        type: 'targetProfile',
        nbTubes: 5,
      });

      // when
      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );
      const link = screen.getByRole('link', {
        name: t('pages.catalogue.modal.open-modal', { name: 'Ma super formation' }),
      });

      // then
      assert.strictEqual(link.getAttribute('href'), '/catalogue/all?courseId=targetProfile-1');
    });
  });

  module('for a "blueprint" type course', function () {
    test('it shows the "Parcours apprenant" type tag', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', { name: 'Mon parcours', type: 'blueprint', nbModules: 4 });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );
      const card = await screen.getByRole('article');

      assert.dom(within(card).getByText(t('pages.catalogue.card.tag.blueprint'))).exists();
    });

    test('it shows the number of modules', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', { name: 'Mon parcours', type: 'blueprint', nbModules: 4 });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );

      assert.dom(screen.getByText(t('pages.catalogue.card.modules-count', { count: 4 }))).exists();
    });

    test('it shows the estimated duration span', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', {
        name: 'Mon parcours',
        type: 'blueprint',
        nbModules: 4,
        durationSpan: 'very_short',
      });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );

      const durationLabel = t('pages.catalogue.duration.options.very-short');
      assert.dom(screen.getByText(durationLabel)).exists();
      assert.dom(screen.getByLabelText(t('pages.catalogue.duration.aria-label', { duration: durationLabel }))).exists();
    });

    test('it does not show duration span when it is not set', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', { name: 'Mon parcours', type: 'blueprint', nbModules: 4 });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );

      assert.dom(screen.queryByLabelText(/Durée estimée/)).doesNotExist();
      assert.dom(screen.queryByText('•')).doesNotExist();
    });

    test('it should have a link to open modal with the correct blueprintId', async function (assert) {
      // given
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', {
        id: 'blueprint-2',
        sourceId: '2',
        name: 'Ma super formation',
        type: 'blueprint',
        nbTubes: 5,
      });

      // when
      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );
      const link = screen.getByRole('link', {
        name: t('pages.catalogue.modal.open-modal', { name: 'Ma super formation' }),
      });

      // then
      assert.strictEqual(link.getAttribute('href'), '/catalogue/all?courseId=blueprint-2');
    });
  });

  module('course category', function () {
    test('it shows the category label when a category is set', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', {
        name: 'Ma formation',
        type: 'blueprint',
        nbModules: 1,
        category: 'COMPETENCES',
      });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );

      assert.dom(screen.getByText(t('pages.campaign-creation.tags.COMPETENCES'))).exists();
    });

    test('it shows no category label when the course has no category', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', {
        name: 'Ma formation',
        type: 'targetProfile',
        nbTubes: 1,
        category: null,
      });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );

      assert.notOk(screen.queryByText(t('pages.campaign-creation.tags.COMPETENCES')));
    });
  });

  module('simplified access', function () {
    test('it shows the simplified access mention when enabled', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', {
        name: 'Ma formation',
        type: 'targetProfile',
        nbTubes: 2,
        isSimplifiedAccess: true,
      });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );
      assert.dom(screen.getByText(t('pages.catalogue.card.simplified-access'))).exists();
    });

    test('it does not show the simplified access mention when disabled', async function (assert) {
      const store = this.owner.lookup('service:store');
      const course = store.createRecord('course', {
        name: 'Ma formation',
        type: 'targetProfile',
        nbTubes: 2,
        isSimplifiedAccess: false,
      });

      const screen = await render(
        <template><CourseCard @course={{course}} @type="all" @selectCourse={{selectCourse}} /></template>,
      );

      assert.notOk(screen.queryByText(t('pages.catalogue.card.simplified-access')));
    });
  });
});
