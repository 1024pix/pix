import { randomUUID } from 'node:crypto';

import { expect } from '@playwright/test';

import { test } from '../../fixtures/index.ts';
import { getGarTokenForNewUser } from '../../helpers/auth.ts';
import { buildOrganizationLearner, createCampaignInDB, knex } from '../../helpers/db.ts';
import { ReconciliationPage } from '../../pages/pix-app/index.ts';

let uid: string;
let nationalStudentId: string;
let code: string;
let firstName: string;
let lastName: string;
let birthdate: string;

test.beforeEach(async () => {
  uid = randomUUID().slice(-8);
  firstName = 'Alain';
  lastName = `Deloin-${uid}`;
  birthdate = '2010-07-10';
  nationalStudentId = `sco-${uid}`;
  code = `A${uid.toLocaleUpperCase()}`;
});

async function createData(organizationExternalId: string) {
  const { id: organizationId } = await knex('organizations').where('externalId', organizationExternalId).first();
  await createCampaignInDB({ name: 'campagne', code, title: 'campagne eval', organizationId });
  await buildOrganizationLearner({
    firstName,
    lastName,
    birthdate,
    isDisabled: false,
    nationalStudentId,
    organizationId,
  });
}

test('Join a SCO campaign and reconcile', async ({ pixAppUserContext }) => {
  await test.step('log user', async function () {
    await createData('SCO_MANAGING');
  });

  await test.step('logged user reconcile before joining campaign', async function () {
    const page = await pixAppUserContext.newPage();
    await page.goto(process.env.PIX_APP_URL as string);
    await page.getByRole('link', { name: "J'ai un code" }).click();
    await page.getByLabel('Saisir votre code pour').fill(code);
    await page.getByRole('button', { name: 'Accéder au parcours' }).click();
    await page.getByRole('button', { name: 'Je commence' }).click();
    const reconcilePage = new ReconciliationPage(page);
    await reconcilePage.reconcile(
      firstName,
      lastName,
      new Date(birthdate).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      true,
    );
    await expect(page).toHaveURL(/didacticiel/);
  });
});

test('Join a SCO campaign and reconcile from GAR', async ({ page }) => {
  await test.step('log user', async function () {
    await createData('SCO_MANAGING');
    const token = getGarTokenForNewUser(firstName, lastName);
    await page.goto(process.env.PIX_APP_URL + `/campagnes/?externalUser=${token}`);
  });

  await test.step('logged user reconcile before joining campaign', async function () {
    await page.getByLabel('Saisir votre code pour').fill(code);
    await page.getByRole('button', { name: 'Accéder au parcours' }).click();
    await page.getByLabel('Saisir votre code pour').fill(code);
    await page.getByRole('button', { name: 'Je commence' }).click();
    const reconcilePage = new ReconciliationPage(page);
    await reconcilePage.reconcileGar(
      firstName,
      lastName,
      new Date(birthdate).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    );
    await expect(page).toHaveURL(/didacticiel/);
  });
});
