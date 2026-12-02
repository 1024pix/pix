import { randomUUID } from 'node:crypto';

import type { BrowserContext, Page } from '@playwright/test';

import { expect, test } from '../../fixtures/index.ts';
import { getGarTokenForExistingUser } from '../../helpers/auth.ts';
import { buildFreshPixAppUser, knex } from '../../helpers/db.js';
import { PIX_APP_USER_DATA } from '../../helpers/db-data.ts';
import { createUserInDB } from '../../helpers/db-utils.ts';
import { LoginPage, ResetPasswordPage } from '../../pages/pix-app/index.js';

let uid: string;
test.beforeEach(function () {
  uid = randomUUID().slice(-4);
});

test('Signup, logout and login', async ({ page }: { page: Page }) => {
  await page.goto(process.env.PIX_APP_URL as string);
  const email = `buffy.summers.${uid}@example.net`;

  await test.step('Signup', async () => {
    const loginPage = new LoginPage(page);
    await loginPage.signup('Buffy', 'Summers', email, 'Coucoulesdevs66');

    await expect(page.locator('#main')).toContainText('Bonjour Buffy');
    await expect(page).toHaveTitle('Accueil | Pix');
  });

  await test.step('Logout and login', async function () {
    await page.getByRole('button', { name: 'Buffy' }).click();
    await page.getByRole('link', { name: 'Se déconnecter' }).click();

    await expect(page).toHaveTitle('Connexion | Pix');

    const loginPage = new LoginPage(page);
    await loginPage.login(email, 'Coucoulesdevs66');

    await expect(page.locator('#main')).toContainText('Bonjour Buffy');
    await expect(page).toHaveTitle('Accueil | Pix');
  });
});

test('Login as existing GAR user and logout', async ({ page }) => {
  const token = getGarTokenForExistingUser(PIX_APP_USER_DATA.id);
  await page.goto(process.env.PIX_APP_URL + `/connexion/gar#${token}`);

  await expect(page).toHaveTitle('Accueil | Pix');

  await page.getByRole('button', { name: PIX_APP_USER_DATA.firstName }).click();
  await page.getByRole('link', { name: 'Se déconnecter' }).click();

  await expect(page.locator('main')).toContainText('Vous êtes bien déconnecté(e).');
});

test('Login as GAR user while another user is already logged in, then logout', async ({
  pixAppUserContext,
}: {
  pixAppUserContext: BrowserContext;
}) => {
  const garUserId = await buildFreshPixAppUser(
    'Willow',
    'Rosenberg',
    `willow.rosenberg.${uid}@example.net`,
    'Coucoulesdevs66',
    false,
  );
  const page = await pixAppUserContext.newPage();

  await test.step('Already logged in as another user', async () => {
    await page.goto(process.env.PIX_APP_URL + '/accueil');
    await expect(page.getByRole('button', { name: PIX_APP_USER_DATA.firstName })).toBeVisible();
  });

  await test.step('Login as GAR user', async () => {
    const token = getGarTokenForExistingUser(garUserId);
    await page.goto(process.env.PIX_APP_URL + `/connexion/gar#${token}`);

    await expect(page).toHaveTitle('Accueil | Pix');
    await expect(page.getByRole('button', { name: 'Willow' })).toBeVisible();
  });

  await test.step('Logout', async () => {
    await page.getByRole('button', { name: 'Willow' }).click();
    await page.getByRole('link', { name: 'Se déconnecter' }).click();

    await expect(page.locator('main')).toContainText('Vous êtes bien déconnecté(e).');
  });
});

test('Redirects to login page when the session has expired', async ({ page }) => {
  const token = getGarTokenForExistingUser(PIX_APP_USER_DATA.id, '4s');
  await page.goto(process.env.PIX_APP_URL + `/connexion/gar#${token}`);

  await expect(page).toHaveTitle('Accueil | Pix');
  await expect(page.getByRole('button', { name: PIX_APP_USER_DATA.firstName })).toBeVisible();

  // the token is checked by the API, so the browser clock cannot be used to expire it
  await page.waitForTimeout(5000);
  await page.goto(process.env.PIX_APP_URL + '/mes-certifications');

  await expect(page).toHaveTitle('Connexion | Pix');
});

test('Accept the new terms of service', async ({ page }: { page: Page }) => {
  const email = `buffy.summers.${uid}@example.net`;
  await buildFreshPixAppUser('Buffy', 'Summers', email, 'Coucoulesdevs66', true);

  await page.goto(process.env.PIX_APP_URL as string);

  await test.step('Login and revalidate terms of service', async () => {
    await expect(page).toHaveTitle('Connexion | Pix');

    const loginPage = new LoginPage(page);
    await loginPage.login(email, 'Coucoulesdevs66', true);

    await expect(page.locator('#main')).toContainText('Bonjour Buffy');
    await expect(page).toHaveTitle('Accueil | Pix');
  });
});

test('Redirects user to update password', async ({ page }: { page: Page }) => {
  const uid = randomUUID().slice(-8);
  await createUserInDB(
    {
      firstName: 'JeDoisChanger',
      lastName: 'DeMotDePasse',
      email: `jedoischanger${uid}@example.net`,
      rawPassword: 'pix123',
      cgu: true,
      shouldChangePassword: true,
      pixCertifTermsOfServiceAccepted: false,
      mustValidateTermsOfService: false,
    },
    knex,
  );

  await page.goto(process.env.PIX_APP_URL as string);
  await test.step('Login and reset password', async () => {
    const loginPage = new LoginPage(page);
    const resetPasswordPage = (await loginPage.login(
      `jedoischanger${uid}@example.net`,
      'pix123',
      false,
    )) as ResetPasswordPage;
    await resetPasswordPage.resetPassword('Azerty123*');

    await expect(page.getByText('Bonjour JeDoisChanger')).toBeVisible();
    await expect(page).toHaveTitle('Accueil | Pix');
  });

  await test.step('Logout and login with new password', async () => {
    await page.getByRole('button', { name: 'JeDoisChanger' }).click();
    await page.getByRole('link', { name: 'Se déconnecter' }).click();

    await expect(page).toHaveTitle('Connexion | Pix');

    const loginPage = new LoginPage(page);
    await loginPage.login(`jedoischanger${uid}@example.net`, 'Azerty123*');

    await expect(page.getByText('Bonjour JeDoisChanger')).toBeVisible();
    await expect(page).toHaveTitle('Accueil | Pix');
  });
});
