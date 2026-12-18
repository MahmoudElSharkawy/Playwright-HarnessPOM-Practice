import { type Locator, type Page } from '@playwright/test';
import { step } from 'allure-js-commons';
import { applications } from '../config/applications';
import { UiActions } from '../utils/UiActions';
import { expectToBe, expectToBeVisible, expectToHaveNoHorizontalOverflow, expectToHaveText, expectToHaveURL, expectToHaveValue } from '../utils/Expects';
import { type CatalogProduct } from './ProductsPage';

export class ProductDetailsPage {
  readonly page: Page;
  readonly url = applications.app.url + '/product_details';
  private readonly ui = new UiActions();

  // Locators
  private readonly name_header: Locator;
  private readonly category_txt: Locator;
  private readonly price_txt: Locator;
  private readonly availability_txt: Locator;
  private readonly condition_txt: Locator;
  private readonly brand_txt: Locator;
  private readonly quantity_input: Locator;
  private readonly addToCart_button: Locator;
  private readonly addedProductCart_link: Locator;

  constructor(page: Page) {
    this.page = page;
    const information_section = page.locator('.product-information');
    const detailFields = information_section.locator('p');
    this.name_header = information_section.getByRole('heading', { level: 2 });
    this.category_txt = detailFields.filter({ hasText: /^Category:/ });
    this.price_txt = information_section.locator(':scope > span > span');
    this.availability_txt = detailFields.filter({ hasText: /^Availability:/ });
    this.condition_txt = detailFields.filter({ hasText: /^Condition:/ });
    this.brand_txt = detailFields.filter({ hasText: /^Brand:/ });
    this.quantity_input = information_section.getByRole('spinbutton');
    this.addToCart_button = information_section.getByRole('button', { name: /Add to cart$/i });
    this.addedProductCart_link = page.locator('#cartModal').getByRole('link', { name: /View Cart$/ });
  }

  ///// Actions
  async navigate(productId: number): Promise<void> {
    await step('Open the details page for product ' + productId, async () =>
      this.ui.gotoInteractive(this.page, this.url + '/' + productId),
    );
  }

  async enterQuantity(quantity: string): Promise<void> {
    await step('Enter product quantity ' + quantity, async () => this.ui.fill(this.quantity_input, quantity));
  }

  async addToCart(): Promise<void> {
    await step('Add the selected product to the cart', async () => {
      // The purchase handler is attached after the initial details markup renders.
      await this.page.waitForLoadState('load');
      await this.ui.click(this.addToCart_button);
    });
  }

  async openCartAfterAddition(): Promise<void> {
    await step('Open View Cart after the product is added', async () => this.ui.click(this.addedProductCart_link));
  }

  async inspectInformationByScrolling(): Promise<boolean> {
    return step('Scroll to all six product information fields', async () =>
      this.ui.areReadableAfterScrolling([
        this.name_header, this.category_txt, this.price_txt, this.availability_txt, this.condition_txt, this.brand_txt,
      ]),
    );
  }

  async inspectPurchaseControlsByScrolling(): Promise<boolean> {
    return step('Scroll to the quantity input and Add to cart', async () =>
      this.ui.areReadableAfterScrolling([this.quantity_input, this.addToCart_button]),
    );
  }

  ///// Validations
  async verifyInformationLayout(readable: boolean): Promise<void> {
    await step('Verify the six details fields are readable without horizontal scrolling', async () => {
      await expectToHaveNoHorizontalOverflow('the product details page', this.page);
      expectToBe('whether all six product details fields are readable and unobscured', readable, true);
    });
  }

  async verifyPurchaseControlsLayout(readable: boolean): Promise<void> {
    await step('Verify the purchase controls are readable and reachable without horizontal scrolling', async () => {
      await expectToHaveNoHorizontalOverflow('the product details page', this.page);
      expectToBe('whether both purchase controls are readable and unobscured', readable, true);
    });
  }

  async verifyQuantity(quantity: string): Promise<void> {
    await step('Verify the product quantity is ' + quantity, async () =>
      expectToHaveValue('the product quantity', this.quantity_input, quantity),
    );
  }

  async verifyProduct(product: CatalogProduct): Promise<void> {
    await step('Verify the matching details page for ' + product.name, async () => {
      await expectToHaveURL(this.page, new URL(product.destination, this.url).href);
      await expectToBeVisible('the selected product name', this.name_header);
      await expectToHaveText('the selected product name', this.name_header, product.name, { useInnerText: true });
    });
  }

  async verifyInformation(product: CatalogProduct): Promise<void> {
    await step('Verify the populated information for ' + product.name, async () => {
      await expectToHaveText('the product name', this.name_header, product.name, { useInnerText: true });
      await expectToBeVisible('the category', this.category_txt);
      await expectToHaveText('the populated category', this.category_txt, /^Category:\s*\S/, { useInnerText: true });
      await expectToBeVisible('the price', this.price_txt);
      await expectToHaveText('the populated price', this.price_txt, /\S/, { useInnerText: true });
      await expectToBeVisible('the availability', this.availability_txt);
      await expectToHaveText('the populated availability', this.availability_txt, /^Availability:\s*\S/, { useInnerText: true });
      await expectToBeVisible('the condition', this.condition_txt);
      await expectToHaveText('the populated condition', this.condition_txt, /^Condition:\s*\S/, { useInnerText: true });
      await expectToBeVisible('the brand', this.brand_txt);
      await expectToHaveText('the populated brand', this.brand_txt, /^Brand:\s*\S/, { useInnerText: true });
    });
  }

  async verifyPurchaseControls(): Promise<void> {
    await step('Verify the purchase controls are visible', async () => {
      await expectToBeVisible('the quantity input', this.quantity_input);
      await expectToBeVisible('Add to cart', this.addToCart_button);
    });
  }
}
