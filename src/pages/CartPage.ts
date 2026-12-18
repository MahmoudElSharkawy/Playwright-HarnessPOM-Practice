import { type Page, type Locator } from '@playwright/test';
import { step } from 'allure-js-commons';
import { applications } from '../config/applications';
import { UiActions } from '../utils/UiActions';
import { type CatalogProduct } from './ProductsPage';
import { expectToHaveText, expectToContainText, expectToBeVisible, expectToBeHidden, expectToHaveURL, expectToHaveCount, expectToHaveAttribute } from '../utils/Expects';

export class CartPage {
  readonly page: Page;
  readonly url = `${applications.app.url}/view_cart`;
  private readonly ui = new UiActions();
  // Locators
  private readonly productNames_link: Locator;
  private readonly cartItems_row: Locator;
  private readonly emptyCart_msg: Locator;
  private readonly checkout_button: Locator;
  private readonly registerLogin_link: Locator;

  constructor(page: Page) {
    this.page = page;
    this.productNames_link = page
      .getByRole('row')
      .getByRole('link')
      .filter({ hasText: /[A-Za-z]/ });
    this.cartItems_row = page.locator('#cart_info_table tbody tr');
    this.emptyCart_msg = page.locator('#empty_cart');
    this.checkout_button = page.getByText('Proceed To Checkout', { exact: true });
    this.registerLogin_link = page.getByRole('link', { name: 'Register / Login', exact: true });
  }

  private product_row(productName: string): Locator {
    return this.page.getByRole('row').filter({
      has: this.page.getByRole('link', { name: productName, exact: true }),
    });
  }

  private productQuantity_cell(productName: string): Locator {
    return this.product_row(productName).locator('.cart_quantity');
  }

  private ownedProduct_link(product: CatalogProduct): Locator {
    return this.page.getByRole('link', { name: product.name, exact: true }).and(
      this.page.locator('a[href=' + JSON.stringify(product.destination) + ']'),
    );
  }

  private ownedProduct_row(product: CatalogProduct): Locator {
    return this.cartItems_row.filter({ has: this.ownedProduct_link(product) });
  }

  ///// Actions
  async navigate(): Promise<void> {
    await step('Navigate to the Shopping Cart', async () => this.ui.gotoInteractive(this.page, this.url));
  }

  async proceedToCheckout(): Promise<void> {
    await step('Proceed To Checkout', async () => this.ui.click(this.checkout_button));
  }

  async followRegisterLogin(): Promise<void> {
    await step('Follow the checkout Register / Login path', async () => this.ui.click(this.registerLogin_link));
  }

  ///// Validations
  async verifyGuestCartEmpty(): Promise<void> {
    await step('Verify there are no items in the guest cart', async () => {
      await expectToHaveURL(this.page, this.url);
      await expectToBeVisible('the empty guest cart message', this.emptyCart_msg);
      await expectToHaveCount('the guest cart product rows', this.cartItems_row, 0, 'row');
    });
  }

  async verifyOnlyProduct(product: CatalogProduct, quantity: string): Promise<void> {
    await step('Verify the guest cart has only ' + product.name + ' at quantity ' + quantity, async () => {
      await expectToHaveURL(this.page, this.url);
      await expectToHaveCount('the guest cart product rows', this.cartItems_row, 1, 'row');
      const item = this.ownedProduct_row(product).locator(this.ownedProduct_link(product));
      await expectToHaveText('the cart product name', item, product.name);
      await expectToHaveAttribute('the cart product destination', item, 'href', product.destination);
      await this.verifyProductQuantity(product.name, quantity);
    });
  }

  async verifyCartEmpty(expectedMessage: string): Promise<void> {
    await step(`Verify the cart is empty: ${expectedMessage}`, async () => {
      await expectToHaveURL(this.page, this.url);
      await expectToBeVisible('the empty cart message', this.emptyCart_msg);
      await expectToContainText('the empty cart message', this.emptyCart_msg, expectedMessage);
      await expectToBeHidden('Proceed To Checkout', this.checkout_button);
    });
  }

  async verifyProducts(expectedNames: string[]): Promise<void> {
    await step(`Verify cart products: ${expectedNames.join(', ')}`, async () => {
      await expectToHaveURL(this.page, this.url);
      await expectToHaveText('the cart product names', this.productNames_link, expectedNames);
      await expectToBeVisible('Proceed To Checkout', this.checkout_button);
    });
  }

  async verifyRegisterLoginRequired(expectedPath: string): Promise<void> {
    await step('Verify checkout requires Register / Login', async () => {
      await expectToHaveText('the checkout authentication path', this.registerLogin_link, expectedPath);
      await expectToBeVisible('the checkout authentication path', this.registerLogin_link);
    });
  }

  async verifyProductQuantity(productName: string, expectedQuantity: string): Promise<void> {
    await step(`Verify ${productName} has cart quantity ${expectedQuantity}`, async () => {
      const product = this.product_row(productName);
      await expectToHaveCount('the exact cart product row', product, 1, 'row');
      await expectToHaveText('the cart product quantity', this.productQuantity_cell(productName), expectedQuantity);
    });
  }
}
