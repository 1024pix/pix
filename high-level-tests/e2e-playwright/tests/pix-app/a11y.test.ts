import { randomUUID } from 'node:crypto';

import { AxeBuilder } from '@axe-core/playwright';
import type { BrowserContext, Page } from '@playwright/test';

import { expect, test } from '../../fixtures/index.ts';
import {
  buildExistingOrganizationLearner,
  buildFreshPixAppUser,
  createCampaignInDB,
  createCampaignParticipationInDB,
  createOrganizationInDB,
  knex,
} from '../../helpers/db.ts';
import {
  ChallengePage,
  FinalCheckpointPage,
  IntermediateCheckpointPage,
  LoginPage,
  StartCampaignPage,
} from '../../pages/pix-app/index.ts';

type Viewport = { width: number; height: number };

const viewports: Viewport[] = [
  { width: 350, height: 667 },
  { width: 1280, height: 800 },
];

const authenticatedRoutes: { path: string; title: string; knownViolations?: string }[] = [
  {
    path: '/accueil',
    title: 'Accueil | Pix',
    knownViolations:
      'Known violation: heading-order (competence card h4 right after the h2 section title). Remove test.fail once fixed in mon-pix.',
  },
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

authenticatedRoutes.forEach(({ path, title, knownViolations }) => {
  viewports.forEach((viewport) => {
    test(`check a11y for route ${path} (${viewportLabel(viewport)})`, async ({
      pixAppUserContext,
    }: {
      pixAppUserContext: BrowserContext;
    }) => {
      test.fail(Boolean(knownViolations), knownViolations);
      const page = await pixAppUserContext.newPage();
      await expectPageToBeAccessible(page, { path, title, viewport });
    });
  });
});

test.describe('not authenticated', () => {
  const notAuthenticatedRoutes: { path: string; title: string; knownViolations?: string }[] = [
    { path: '/campagnes', title: "J'ai un code | Pix" },
    { path: '/connexion', title: 'Connexion | Pix' },
    { path: '/inscription', title: 'Inscription | Pix' },
    { path: '/mot-de-passe-oublie', title: 'Mot de passe oublié | Pix' },
    { path: '/nonconnecte', title: 'Déconnecté | Pix' },
    {
      path: '/recuperer-mon-compte',
      title: 'Récupérer mon compte | Pix',
      knownViolations:
        'Known violations: aria-hidden-focus and aria-prohibited-attr (INE help tooltip), landmark-one-main and region (no <main> landmark). Remove test.fail once fixed in mon-pix.',
    },
    { path: '/verification-certificat', title: 'Vérifier un certificat Pix | Pix' },
  ];

  notAuthenticatedRoutes.forEach(({ path, title, knownViolations }) => {
    viewports.forEach((viewport) => {
      test(`check a11y for not authenticated route ${path} (${viewportLabel(viewport)})`, async ({ page }) => {
        test.fail(Boolean(knownViolations), knownViolations);
        await expectPageToBeAccessible(page, { path, title, viewport });
      });
    });
  });

  test.describe('campaign landing page', () => {
    let campaignCode: string;

    test.beforeAll(async () => {
      campaignCode = `A11YLP${randomUUID().slice(-4).toUpperCase()}`;
      const organizationId = await createOrganizationInDB({
        type: 'SCO',
        externalId: '123',
        isManagingStudents: false,
      });
      await createCampaignInDB({
        name: 'A11y',
        code: campaignCode,
        title: 'A11y Campaign',
        organizationId,
        type: 'ASSESSMENT',
      });
    });

    viewports.forEach((viewport) => {
      test(`check a11y for not authenticated route /campagnes/:code/presentation (${viewportLabel(viewport)})`, async ({
        page,
      }) => {
        await expectPageToBeAccessible(page, {
          path: `/campagnes/${campaignCode}/presentation`,
          title: /^Présentation \|/,
          viewport,
        });
      });
    });
  });

  test.describe('module', () => {
    let module: { shortId: string; slug: string; title: string };

    test.beforeAll(async () => {
      module = await knex('learningcontent.modules')
        .select('shortId', 'slug', 'title')
        .where({ slug: 'bac-a-sable' })
        .first();
    });

    ['details', 'passage'].forEach((step) => {
      viewports.forEach((viewport) => {
        test(`check a11y for not authenticated route /modules/:shortId/bac-a-sable/${step} (${viewportLabel(viewport)})`, async ({
          page,
        }) => {
          await expectPageToBeAccessible(page, {
            path: `/modules/${module.shortId}/${module.slug}/${step}`,
            title: new RegExp(module.title),
            viewport,
          });
        });
      });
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
    test(`check a11y for route /mes-parcours (${viewportLabel(viewport)})`, async ({ page }) => {
      await page.goto(`${process.env.PIX_APP_URL}`);
      await new LoginPage(page).login(email, rawPassword);
      await expectPageToBeAccessible(page, { path: '/mes-parcours', title: 'Mes parcours | Pix', viewport });
    });
  });
});

test.describe('campaign assessment results', () => {
  let campaignCode: string;
  let storageState: Awaited<ReturnType<BrowserContext['storageState']>>;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    const uid = randomUUID().slice(-5).toUpperCase();
    campaignCode = `A11Y${uid}`;
    const email = `a11y.campaign-results.${uid}@example.net`;
    const rawPassword = 'Azerty123*';

    await test.step('creates campaign and user', async () => {
      const organizationId = await createOrganizationInDB({
        type: 'PRO',
        externalId: '123',
        isManagingStudents: false,
      });
      const campaignId = await createCampaignInDB({
        name: 'A11y',
        code: campaignCode,
        title: 'A11y Campaign',
        organizationId,
        type: 'ASSESSMENT',
      });
      const skillIds: string[] = await knex('learningcontent.skills')
        .pluck('learningcontent.skills.id')
        .join('target-profile_tubes', 'target-profile_tubes.tubeId', 'learningcontent.skills.tubeId')
        .join('campaigns', 'campaigns.targetProfileId', 'target-profile_tubes.targetProfileId')
        .where('campaigns.id', campaignId)
        .where('learningcontent.skills.status', 'actif')
        .whereRaw('learningcontent.skills.level <= "target-profile_tubes".level');
      await test.step(`inserts ${skillIds.length} campaign skills`, async () => {
        await knex('campaign_skills').insert(skillIds.map((skillId) => ({ campaignId, skillId })));
      });
      await buildFreshPixAppUser('Grace', 'Hopper', email, rawPassword, false);
    });

    const context = await browser.newContext();
    const page = await context.newPage();
    await test.step('logs in', async () => {
      await page.goto(`${process.env.PIX_APP_URL}`);
      await new LoginPage(page).login(email, rawPassword);
    });
    await test.step('starts the campaign', async () => {
      await page.goto(`${process.env.PIX_APP_URL}/campagnes`);
      await new StartCampaignPage(page).goToFirstChallenge(campaignCode);
    });
    let challengeCount = 0;
    while (!page.url().includes('finalCheckpoint=true')) {
      challengeCount += 1;
      await test.step(`skips challenge ${challengeCount} (${page.url()})`, async () => {
        await new ChallengePage(page).skip();
      });
      if (page.url().includes('/checkpoint') && !page.url().includes('finalCheckpoint=true')) {
        await test.step('goes through intermediate checkpoint', async () => {
          await new IntermediateCheckpointPage(page).goNext();
        });
      }
    }
    await test.step('goes to results', async () => {
      await new FinalCheckpointPage(page).goToResults();
    });
    storageState = await context.storageState();
    await context.close();
  });

  viewports.forEach((viewport) => {
    test(`check a11y for route /campagnes/:code/evaluation/resultats (${viewportLabel(viewport)})`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ storageState });
      const page = await context.newPage();
      await expectPageToBeAccessible(page, {
        path: `/campagnes/${campaignCode}/evaluation/resultats`,
        title: /^Résultat \|/,
        viewport,
      });
      await context.close();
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
    test(`check a11y for route /competences/:id/details (${viewportLabel(viewport)})`, async ({
      pixAppUserContext,
    }: {
      pixAppUserContext: BrowserContext;
    }) => {
      const page = await pixAppUserContext.newPage();
      await expectPageToBeAccessible(page, {
        path: `/competences/${competence.id}/details`,
        title: `${competence.title} | Compétence | Pix`,
        viewport,
      });
    });
  });
});

async function expectPageToBeAccessible(
  page: Page,
  { path, title, viewport }: { path: string; title: string | RegExp; viewport: Viewport },
) {
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(process.env.PIX_APP_URL + path);
  await expect(page).toHaveTitle(title, { timeout: 10_000 });

  const accessibilityScanResults = await new AxeBuilder({ page }).analyze();

  expect(accessibilityScanResults.violations).toEqual([]);
}

function viewportLabel({ width, height }: Viewport) {
  return `${width}x${height}`;
}
