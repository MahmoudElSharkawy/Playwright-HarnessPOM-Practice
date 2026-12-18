import { test, type Browser } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as allure from 'allure-js-commons';
import { CartPage } from '../src/pages/CartPage';
import { HomePage } from '../src/pages/HomePage';
import { HeaderPage } from '../src/pages/HeaderPage';
import { ProductsPage, type CatalogProduct } from '../src/pages/ProductsPage';
import { ProductDetailsPage } from '../src/pages/ProductDetailsPage';
import { startUiScreenshotTiming } from '../src/utils/UiScreenshot';
import { blockThirdPartyAdvertising } from '../src/utils/NetworkControls';

let catalogData: typeof import('../resources/testData/ProductCatalogTestJsonFile.json');

async function visitGuestCatalog(
  browser: Browser,
  viewport: { width: number; height: number },
  heading: string,
  visit: (products: ProductsPage, details: ProductDetailsPage, cart: CartPage) => Promise<void>,
): Promise<void> {
  await using context = await browser.newContext({ viewport, deviceScaleFactor: 1, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const home = new HomePage(page);
  const header = new HeaderPage(page);
  const products = new ProductsPage(page);
  const details = new ProductDetailsPage(page);
  const cart = new CartPage(page);

  await blockThirdPartyAdvertising(page);
  await home.navigate();
  await home.verifyShopperViewport(viewport);
  await header.verifyGuest();
  await header.openCart();
  await cart.verifyGuestCartEmpty();
  await header.openProducts();
  await products.verifyCatalog(heading);
  await visit(products, details, cart);
}

async function verifyGuestPurchase(details: ProductDetailsPage, cart: CartPage, product: CatalogProduct, quantity: string): Promise<void> {
  await details.enterQuantity(quantity);
  await details.verifyQuantity(quantity);
  await details.addToCart();
  await details.openCartAfterAddition();
  await cart.verifyOnlyProduct(product, quantity);
}

async function verifyGuestCartQuantity(browser: Browser, quantity: string): Promise<void> {
  const data = catalogData.tc188;
  await visitGuestCatalog(browser, data.viewport, data.heading, async (products, details, cart) => {
    const product = await products.readFirstCatalogProduct();
    await products.verifyFirstCatalogProduct(product);
    await products.openFirstProductDetails();
    await details.verifyProduct(product);
    await verifyGuestPurchase(details, cart, product, quantity);
  });
}

async function verifyResponsiveGuestCart(browser: Browser, viewport: { width: number; height: number }): Promise<void> {
  const data = catalogData.tc187;
  await visitGuestCatalog(browser, viewport, data.heading, async (products, details, cart) => {
    await products.verifyCatalogProductActions(await products.readCatalogProducts());
    await products.verifyCatalogLayout(await products.inspectCatalogByScrolling());
    const product = await products.readFirstCatalogProduct();
    await products.verifyFirstCatalogProduct(product);
    await products.openFirstProductDetails();
    await details.verifyProduct(product);
    await details.verifyInformation(product);
    await details.verifyInformationLayout(await details.inspectInformationByScrolling());
    await details.verifyPurchaseControlsLayout(await details.inspectPurchaseControlsByScrolling());
    await verifyGuestPurchase(details, cart, product, data.quantity);
  });
}
const feature = 'Story 86 — Browse the Product Catalog and View Product Details';

test.describe(feature, () => {
  test('TC183: Open the ALL PRODUCTS catalog', async ({ page }) => {
    await allure.feature(feature);
    await allure.tms('183');
    const header = new HeaderPage(page);
    const products = new ProductsPage(page);

    await blockThirdPartyAdvertising(page);
    await new HomePage(page).navigate();
    await header.verifyGuest();
    await header.verifyProductsNavigation();
    await header.openProducts();
    await products.verifyCatalog(catalogData.tc183.heading);
    await products.verifyCatalogEntries();
  });

  test('TC184: Open the matching details page from every catalog product', async ({ page }) => {
    await allure.feature(feature);
    await allure.tms('184');
    // Every observed catalog entry requires a separate round trip.
    test.setTimeout(240_000);
    const header = new HeaderPage(page);
    const products = new ProductsPage(page);
    const details = new ProductDetailsPage(page);

    await blockThirdPartyAdvertising(page);
    await new HomePage(page).navigate();
    await header.verifyGuest();
    await header.openProducts();
    await products.verifyCatalog(catalogData.tc184.heading);
    const catalog = await products.readCatalogProducts();
    await products.verifyCatalogProductActions(catalog);
    await products.openProductDetails(catalog[0]);
    await details.verifyProduct(catalog[0]);
    await products.visitRemainingCatalogProducts(catalog, async product => {
      await header.openProducts();
      await products.verifyCatalog(catalogData.tc184.heading);
      await products.openProductDetails(product);
      await details.verifyProduct(product);
    });
  });

  test('TC185: Inspect product information and purchase controls for every catalog product', async ({ page }) => {
    await allure.feature(feature);
    await allure.tms('185');
    // Every observed catalog entry requires a separate round trip and detail inspection.
    test.setTimeout(240_000);
    const header = new HeaderPage(page);
    const products = new ProductsPage(page);
    const details = new ProductDetailsPage(page);

    await blockThirdPartyAdvertising(page);
    await new HomePage(page).navigate();
    await header.verifyGuest();
    await header.openProducts();
    await products.verifyCatalog(catalogData.tc185.heading);
    const catalog = await products.readCatalogProducts();
    await products.verifyCatalogProductActions(catalog);
    await products.openProductDetails(catalog[0]);
    await details.verifyProduct(catalog[0]);
    await details.verifyInformation(catalog[0]);
    await details.verifyPurchaseControls();
    await products.visitRemainingCatalogProducts(catalog, async product => {
      await header.openProducts();
      await products.verifyCatalog(catalogData.tc185.heading);
      await products.openProductDetails(product);
      await details.verifyProduct(product);
      await details.verifyInformation(product);
      await details.verifyPurchaseControls();
    });
  });

  test('TC187: Use catalog and product details at the agreed Chromium viewport sizes', async ({ browser }) => {
    await allure.feature(feature);
    await allure.tms('187');
    // The layout and cart journey runs three times in separate shopper contexts.
    test.setTimeout(180_000);

    await verifyResponsiveGuestCart(browser, catalogData.tc187.mobile);
    await verifyResponsiveGuestCart(browser, catalogData.tc187.tablet);
    await verifyResponsiveGuestCart(browser, catalogData.tc187.desktop);
  });

  test('TC188: Add the selected product with each agreed valid quantity', async ({ browser }) => {
    await allure.feature(feature);
    await allure.tms('188');
    // The case requires a complete cart lifecycle in two isolated browser contexts.
    test.setTimeout(120_000);

    await verifyGuestCartQuantity(browser, catalogData.tc188.firstQuantity);
    await verifyGuestCartQuantity(browser, catalogData.tc188.secondQuantity);
  });

  test.beforeAll(async () => {
    catalogData = JSON.parse(readFileSync(resolve(__dirname, '../resources/testData/ProductCatalogTestJsonFile.json'), 'utf8'));
  });

  test.beforeEach('Track UI screenshot budget', startUiScreenshotTiming);

});
