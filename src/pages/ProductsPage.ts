import { type Page, type Locator } from '@playwright/test';
import { step } from 'allure-js-commons';
import { applications } from '../config/applications';
import { UiActions } from '../utils/UiActions';
import {
  expectToBeVisible, expectToBeEnabled, expectToHaveURL, expectToHaveText,
  expectToHaveValue, expectToHaveAttribute, expectNotToHaveCount, expectToHaveMatchingCount,
  expectToHaveAttributeSet, expectToBeAlignedBefore, expectToFitViewportWidth,
  expectToHaveNoHorizontalOverflow, expectToHaveScrolledFrom,
  expectToShowPlaceholder, expectNotToShowPlaceholder,
  expectToBeAdjacent, expectAllToBeVisibleAndEnabled, expectViewportTargetsToReceivePointer,
  expectToBe, expectToHaveCount,
} from '../utils/Expects';

export interface CatalogProduct {
  name: string;
  destination: string;
}

export class ProductsPage {
  readonly page: Page;
  readonly url = `${applications.app.url}/products`;
  private readonly ui = new UiActions();
  // Locators
  private readonly search_input: Locator;
  private readonly search_button: Locator;
  private readonly continueShopping_button: Locator;
  private readonly catalog_header: Locator;
  private readonly category_header: Locator;
  private readonly productCards_card: Locator;
  private readonly cardsWithDetails_card: Locator;
  private readonly productNames_txt: Locator;
  private readonly productPrices_txt: Locator;
  private readonly firstProductName_txt: Locator;
  private readonly productActions_button: Locator;
  private readonly productDetails_link: Locator;
  private readonly firstProductDetails_link: Locator;

  constructor(page: Page) {
    this.page = page;
    // Stable IDs confirmed through the owned browser's public DOM inspection.
    this.search_input = page.locator('#search_product');
    this.search_button = page.locator('#submit_search');
    this.continueShopping_button = page.getByRole('button', { name: 'Continue Shopping', exact: true });
    this.catalog_header = page.getByRole('heading', { name: /^(All|Searched) Products$/ });
    this.category_header = page.getByRole('heading', { name: 'Category', exact: true });
    this.productCards_card = page.locator('.product-image-wrapper');
    this.productNames_txt = this.productCards_card.locator('.productinfo p');
    this.productPrices_txt = this.productCards_card.locator('.productinfo h2');
    this.firstProductName_txt = this.productCards_card.first().locator('.productinfo p');
    this.productActions_button = this.productCards_card.locator('.productinfo').getByText('Add to cart', { exact: true });
    this.productDetails_link = this.productCards_card.getByRole('link', { name: /View Product$/ });
    this.firstProductDetails_link = this.productCards_card.first().getByRole('link', { name: /View Product$/ });
    const productDestination = page.getByRole('link', { name: /View Product$/ }).and(
      page.locator('a[href^="/product_details/"]'),
    );
    this.cardsWithDetails_card = this.productCards_card.filter({ has: productDestination });
  }

  private addToCart_button(productName: string): Locator {
    return this.page
      .locator('.product-image-wrapper')
      .filter({ has: this.page.getByText(productName, { exact: true }) })
      .locator('.productinfo')
      .getByText('Add to cart', { exact: true });
  }

  private viewProduct_link(product: CatalogProduct): Locator {
    const card = this.productCards_card.filter({
      has: this.page.locator('.productinfo').getByText(product.name, { exact: true }),
    });
    return card.getByRole('link', { name: /View Product$/ }).and(
      this.page.locator('a[href=' + JSON.stringify(product.destination) + ']'),
    );
  }

  ///// Actions
  async navigate(): Promise<void> {
    await step('Navigate to Products', async () => this.ui.gotoInteractive(this.page, this.url));
  }

  async searchProducts(term: string): Promise<void> {
    await step(`Search products for ${term}`, async () => {
      await this.enterSearchTerm(term);
      await this.submitSearch();
    });
  }

  async enterSearchTerm(term: string): Promise<void> {
    await step(`Enter the product search term ${term}`, async () => this.ui.fill(this.search_input, term));
  }

  async submitSearch(): Promise<void> {
    await step('Submit the product search', async () => this.ui.click(this.search_button));
  }

  async navigateOnMobile(viewport: { width: number; height: number }): Promise<void> {
    await step(`Open Products at ${viewport.width} by ${viewport.height}`, async () => {
      await this.page.setViewportSize(viewport);
      await this.navigate();
    });
  }

  async readCatalogProducts(): Promise<CatalogProduct[]> {
    return step('Record each catalog product name and View Product destination', async () =>
      this.productCards_card.evaluateAll(cards => cards.map(card => ({
        name: card.querySelector<HTMLElement>('.productinfo p')?.innerText.trim() ?? '',
        destination: card.querySelector('a[href^="/product_details/"]')?.getAttribute('href') ?? '',
      }))),
    );
  }

  async readFirstCatalogProduct(): Promise<CatalogProduct> {
    return step('Record the first displayed product and its View Product destination', async () => ({
      name: (await this.firstProductName_txt.innerText()).trim(),
      destination: await this.firstProductDetails_link.getAttribute('href') ?? '',
    }));
  }

  async openFirstProductDetails(): Promise<void> {
    await step('Select View Product for the first catalog item', async () => this.ui.click(this.firstProductDetails_link));
  }

  async openProductDetails(product: CatalogProduct): Promise<void> {
    await step('Select View Product for ' + product.name, async () => this.ui.click(this.viewProduct_link(product)));
  }

  async visitRemainingCatalogProducts(
    catalog: CatalogProduct[],
    visit: (product: CatalogProduct) => Promise<void>,
  ): Promise<void> {
    await step('Visit every remaining product from the recorded catalog', async () =>
      this.ui.visitSequentially(catalog.slice(1), visit),
    );
  }

  async inspectCatalogByScrolling(): Promise<boolean> {
    return step('Scroll to every catalog card and its displayed values and View Product action', async () => {
      await this.page.mouse.move(0, 0);
      const cardsReadable = await this.ui.areReadableAfterScrolling([this.productCards_card], false);
      const contentReadable = await this.ui.areReadableAfterScrolling([
        this.productNames_txt, this.productPrices_txt, this.productDetails_link,
      ]);
      await this.ui.trialEachClick(this.productDetails_link);
      return cardsReadable && contentReadable;
    });
  }

  async getCatalogProductDestinations(): Promise<(string | null)[]> {
    return step('Read every initial product destination for the empty-search comparison', async () =>
      this.ui.readAttributeValues(this.productDetails_link, 'href'),
    );
  }

  async reachSearchControls(): Promise<void> {
    await step('Reach the product search controls', async () => {
      await this.search_input.scrollIntoViewIfNeeded();
      await this.search_button.scrollIntoViewIfNeeded();
    });
  }

  async reachSearchResults(): Promise<void> {
    await step('Reach the searched product cards', async () => {
      // This samples the start of the layout; it never selects a named business record.
      await this.productCards_card.first().scrollIntoViewIfNeeded();
      await this.page.mouse.move(0, 0);
    });
  }

  async scrollResults(distance: number): Promise<number> {
    return step(`Scroll through product results by ${distance} pixels`, async () => this.ui.scrollViewport(this.page, distance));
  }

  async addProductToCart(productName: string): Promise<void> {
    await step(`Add ${productName} to the cart`, async () => {
      // Search navigation renders cards before the cart click handlers are attached.
      await this.page.waitForLoadState('load');
      await this.ui.click(this.addToCart_button(productName));
      await this.ui.click(this.continueShopping_button);
    });
  }
  ///// Validations
  async verifyProductAvailable(productName: string): Promise<void> {
    await step(`Verify ${productName} can be added to the cart`, async () => {
      await expectToBeVisible('the product Add to cart action', this.addToCart_button(productName));
      await expectToBeEnabled('the product Add to cart action', this.addToCart_button(productName));
    });
  }

  async verifyCatalog(expectedHeading: string): Promise<void> {
    await step(`Verify Products loads with ${expectedHeading}`, async () => {
      await expectToHaveURL(this.page, this.url);
      await expectToHaveText('the catalog heading', this.catalog_header, expectedHeading);
      await expectNotToHaveCount('the catalog product names', this.productNames_txt, 0, 'product');
    });
  }

  async verifyCatalogLayout(readable: boolean): Promise<void> {
    await step('Verify every catalog card is readable and its View Product action is unobstructed', async () => {
      await expectToHaveMatchingCount('the displayed product names', this.productNames_txt, this.productCards_card, 'name');
      await expectToHaveMatchingCount('the displayed prices', this.productPrices_txt, this.productCards_card, 'price');
      await expectToHaveMatchingCount('the View Product actions', this.productDetails_link, this.productCards_card, 'link');
      await expectAllToBeVisibleAndEnabled('the View Product actions', this.productDetails_link);
      await expectToHaveNoHorizontalOverflow('the product catalog', this.page);
      expectToBe('whether each catalog card and its contents can be read and reached', readable, true);
    });
  }

  async verifyCatalogEntries(): Promise<void> {
    await step('Verify the catalog displays product entries', async () =>
      expectAllToBeVisibleAndEnabled('the catalog product names', this.productNames_txt),
    );
  }

  async verifyFirstCatalogProduct(product: CatalogProduct): Promise<void> {
    await step('Verify the first catalog item has a displayed name and its own View Product action', async () => {
      await expectToBeVisible('the first catalog product name', this.firstProductName_txt);
      await expectToHaveText('the first catalog product name', this.firstProductName_txt, product.name, { useInnerText: true });
      expectToBe('whether the first product has a name and its own destination', product.name !== '' && /^\/product_details\/\d+$/.test(product.destination), true);
      await expectToHaveAttribute('the first View Product action', this.firstProductDetails_link, 'href', product.destination);
    });
  }

  async verifyCatalogProductActions(catalog: CatalogProduct[]): Promise<void> {
    await step('Verify every catalog product has its own View Product action', async () => {
      await this.verifyCatalogEntries();
      await expectToHaveCount('the catalog product names', this.productNames_txt, catalog.length, 'name');
      await expectToHaveCount('the observed catalog actions', this.productDetails_link, catalog.length, 'link');
      await expectToHaveMatchingCount('the cards with product-specific View Product actions', this.cardsWithDetails_card, this.productCards_card, 'card');
      await expectAllToBeVisibleAndEnabled('the catalog View Product actions', this.productDetails_link);
      expectToBe('whether every recorded name and product-specific destination is present', catalog.length > 0 && catalog.every(
        product => product.name !== '' && /^\/product_details\/\d+$/.test(product.destination),
      ), true);
      expectToBe('the number of distinct product destinations', new Set(catalog.map(product => product.destination)).size, catalog.length);
    });
  }

  async verifyCatalogListed(expectedProductIds: number[]): Promise<void> {
    await step('Verify the full product list is displayed', async () =>
      expectToHaveAttributeSet(
        'the listed catalog product destinations',
        this.productDetails_link,
        'href',
        expectedProductIds.map(id => `/product_details/${id}`),
      ),
    );
  }

  async verifySearchControls(): Promise<void> {
    await step('Verify the product search input and action are available', async () => {
      await expectToBeVisible('the product search input', this.search_input);
      await expectToBeEnabled('the product search input', this.search_input);
      await expectToBeVisible('the product search action', this.search_button);
      await expectToBeEnabled('the product search action', this.search_button);
      await expectToBeAdjacent('the product search input and action', this.search_input, this.search_button);
    });
  }

  async verifySearchInput(expectedTerm: string): Promise<void> {
    await step(`Verify the product search input contains ${expectedTerm}`, async () =>
      expectToHaveValue('the product search input', this.search_input, expectedTerm),
    );
  }

  async verifySearchedProducts(expectedHeading: string): Promise<void> {
    await step(`Verify ${expectedHeading} contains a product list`, async () => {
      await expectToHaveText('the search results heading', this.catalog_header, expectedHeading);
      await expectNotToHaveCount('the searched product names', this.productNames_txt, 0, 'product');
    });
  }

  async verifyCatalogRestored(expectedDestinations: (string | null)[], expectedHeading: RegExp): Promise<void> {
    await step('Verify empty search displays every initial catalog product', async () => {
      await expectToHaveText('the allowed empty-search heading', this.catalog_header, expectedHeading);
      await expectToHaveAttributeSet('the complete catalog product destinations', this.productDetails_link, 'href', expectedDestinations);
      await expectAllToBeVisibleAndEnabled('the restored product links', this.productDetails_link);
    });
  }

  async verifySearchPlaceholder(expectedPlaceholder: string): Promise<void> {
    await step(`Verify the product search placeholder is ${expectedPlaceholder}`, async () => {
      await expectToHaveAttribute('the product search input', this.search_input, 'placeholder', expectedPlaceholder);
      await expectToShowPlaceholder('the product search input', this.search_input);
    });
  }

  async verifyPlaceholderReplaced(expectedTerm: string): Promise<void> {
    await step(`Verify typing ${expectedTerm} replaces the search placeholder`, async () => {
      await expectToHaveValue('the product search input', this.search_input, expectedTerm);
      await expectNotToShowPlaceholder('the product search input', this.search_input);
    });
  }

  async verifyMobileSearchLayout(): Promise<void> {
    await step('Verify the mobile search controls are aligned and unobstructed', async () => {
      await expectToFitViewportWidth('the product search input', this.search_input);
      await expectToFitViewportWidth('the product search action', this.search_button);
      await expectToBeAlignedBefore('the search controls', this.search_input, this.search_button, this.category_header);
      await expectToHaveNoHorizontalOverflow('the Products page', this.page);
    });
  }

  async verifyMobileResults(): Promise<void> {
    await step('Verify mobile results are readable with reachable product actions', async () => {
      await expectToFitViewportWidth('the product cards', this.productCards_card);
      await expectToFitViewportWidth('the product names', this.productNames_txt);
      await expectToFitViewportWidth('the Add to cart actions', this.productActions_button);
      await expectToFitViewportWidth('the View Product links', this.productDetails_link);
      await expectToHaveMatchingCount('the Add to cart actions', this.productActions_button, this.productNames_txt, 'action');
      await expectToHaveMatchingCount('the View Product links', this.productDetails_link, this.productNames_txt, 'link');
      await expectAllToBeVisibleAndEnabled('Add to cart actions', this.productActions_button);
      await expectAllToBeVisibleAndEnabled('View Product links', this.productDetails_link);
      await expectViewportTargetsToReceivePointer('Add to cart actions', this.productActions_button);
      await expectViewportTargetsToReceivePointer('View Product links', this.productDetails_link);
      await expectToHaveNoHorizontalOverflow('the Products page', this.page);
    });
  }

  async verifyResultsScrolled(previousY: number): Promise<void> {
    await step('Verify result scrolling works without horizontal overflow', async () => {
      await expectToHaveScrolledFrom('the search results', this.page, previousY);
      await expectToHaveNoHorizontalOverflow('the Products page', this.page);
    });
  }
}
