import { expect, type Page } from '@playwright/test';

import { HomePage } from './HomePage.ts';

export class ResetPasswordPage {
  constructor(public readonly page: Page) {}

  async resetPassword(newRawPassword: string) {
    await expect(this.page).toHaveTitle('Changer mon mot de passe | Pix');
    await this.page.getByLabel('Mot de passe').fill(newRawPassword);
    await this.page.getByRole('button', { name: 'Réinitialiser' }).click();

    await this.page.waitForURL(/\/accueil$/);
    return new HomePage(this.page);
  }
}
