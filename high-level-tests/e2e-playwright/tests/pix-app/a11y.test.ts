import { randomUUID } from 'node:crypto';

import { AxeBuilder } from '@axe-core/playwright';
import type { BrowserContext } from '@playwright/test';

import { expect, test } from '../../fixtures/index.ts';
import {
  buildExistingOrganizationLearner,
  createCampaignInDB,
  createCampaignParticipationInDB,
  createOrganizationInDB,
  knex,
} from '../../helpers/db.ts';
import { LoginPage } from '../../pages/pix-app/index.ts';

const viewports = [
  { width: 350, height: 667 },
  { width: 1280, height: 800 },
];

const routes = [
  // { path: '/accueil', title: 'Accueil | Pix' }, -> TODO FAILING
  { path: '/campagnes', title: "J'ai un code | Pix" },
  { path: '/certifications', title: 'Certifications | Pix' },
  { path: '/competences', title: 'Compétences | Pix' },
  { path: '/mes-formations', title: 'Mes formations | Pix' },
  { path: '/mes-tutos/enregistres', title: 'Mes tutoriels | Pix' },
  { path: '/mes-tutos/recommandes', title: 'Mes tutoriels | Pix' },
  { path: '/mon-compte/informations-personnelles', title: 'Mon compte | Pix' },
  { path: '/mon-compte/langue', title: 'Mon compte | Pix' },
  { path: '/mon-compte/methodes-de-connexion', title: 'Mon compte | Pix' },
  { path: '/plan-du-site', title: 'Plan du site | Pix' },
];

routes.forEach(({ path, title }) => {
  viewports.forEach((viewport) => {
    test(`check a11y for route ${path} (${viewport.width}x${viewport.height})`, async ({
      pixAppUserContext,
    }: {
      pixAppUserContext: BrowserContext;
    }) => {
      const page = await pixAppUserContext.newPage();
      await page.setViewportSize(viewport);
      await page.goto(process.env.PIX_APP_URL + path);
      await expect(page).toHaveTitle(title);

      const accessibilityScanResults = await new AxeBuilder({ page }).analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });
  });
});

test.describe('user tests', () => {
  const rawPassword = 'Azerty123*';
  let email: string;

  test.beforeAll(async () => {
    // /mes-parcours redirects to /accueil when the user has no campaign participation
    const uid = randomUUID().slice(-4);
    email = `a11y.user-tests.${uid}@example.net`;
    const organizationId = await createOrganizationInDB({ type: 'SCO', externalId: '123', isManagingStudents: false });
    const learner = await buildExistingOrganizationLearner({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email,
      birthdate: '1990-01-01',
      nationalStudentId: '123',
      isDisabled: false,
      rawPassword,
      organizationId,
    });
    const campaignId = await createCampaignInDB({
      name: 'A11y',
      code: `A11Y${uid}`,
      title: 'A11y Campaign',
      organizationId,
      type: 'ASSESSMENT',
    });
    await createCampaignParticipationInDB({
      campaignId,
      organizationLearnerId: learner.organizationLearnerId,
      userId: learner.userId,
    });
  });

  viewports.forEach((viewport) => {
    test(`check a11y for route /mes-parcours (${viewport.width}x${viewport.height})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`${process.env.PIX_APP_URL}`);
      await new LoginPage(page).login(email, rawPassword);
      await page.goto(`${process.env.PIX_APP_URL}/mes-parcours`);
      await expect(page).toHaveTitle('Mes parcours | Pix');

      const accessibilityScanResults = await new AxeBuilder({ page }).analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });
  });
});

test.describe('competence details', () => {
  let competence: { id: string; title: string };

  test.beforeAll(async () => {
    const competenceDTO = await knex('learningcontent.competences')
      .select('id')
      .jsonExtract('name_i18n', '$.fr', 'title')
      .where('origin', 'Pix')
      .orderBy('index')
      .first();
    competence = { id: competenceDTO.id, title: competenceDTO.title };
  });

  viewports.forEach((viewport) => {
    test(`check a11y for route /competences/:id/details (${viewport.width}x${viewport.height})`, async ({
      pixAppUserContext,
    }: {
      pixAppUserContext: BrowserContext;
    }) => {
      const page = await pixAppUserContext.newPage();
      await page.setViewportSize(viewport);
      await page.goto(`${process.env.PIX_APP_URL}/competences/${competence.id}/details`);
      await expect(page).toHaveTitle(`${competence.title} | Compétence | Pix`);

      const accessibilityScanResults = await new AxeBuilder({ page }).analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });
  });
});
