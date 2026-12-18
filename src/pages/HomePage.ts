import { type Page } from '@playwright/test';
import { step } from 'allure-js-commons';
import { applications } from '../config/applications';
import { UiActions } from '../utils/UiActions';
import { expectToEqual } from '../utils/Expects';

export class HomePage {
  readonly page: Page;
  readonly url = applications.app.url;
  private readonly ui = new UiActions();

  constructor(page: Page) {
    this.page = page;
  }

  ///// Actions
  async navigate(): Promise<void> {
    await step('Open the application home page', async () => this.ui.gotoInteractive(this.page, this.url));
  }

  ///// Validations
  async verifyShopperViewport(viewport: { width: number; height: number }): Promise<void> {
    await step('Verify the shopper viewport and 100% zoom', async () => {
      const display = await this.page.evaluate(() => ({
        width: innerWidth,
        height: innerHeight,
        zoom: visualViewport?.scale,
      }));
      expectToEqual('the shopper viewport and zoom', display, { ...viewport, zoom: 1 });
    });
  }
}
