import { expect, type Locator, type Page } from '@playwright/test';
import { infoEnabled, loggingDefaults } from '../config/logging';
import { captureUi } from './UiScreenshot';
import { Logger } from './Logger';

/**
 * Assertion-message facade (2026-09-08 "Assertion-message facade" ruling — the one
 * sanctioned `expect` home in utils; utility-classes playbook §18).
 *
 * Playwright renders a value assertion's Allure step as a bare `Expect "toBe"`:
 * expected values reach only the trace viewer, never reporters — the custom-message
 * 2nd argument of `expect()` is the sole reporter-visible channel, and it replaces
 * the step title verbatim (discarding the default `not`/`soft` markers, which is why
 * every negated wrapper states `not` in its own message).
 *
 * These generic wrappers implement the canonical grammar ONCE:
 * `Expect <subject> to <verb phrase> <formatted expected>`. Business layers pass a
 * business subject phrase ("the quote response status") and the same values the
 * matcher receives — the facade knows verbs, never domain nouns (practice 1 litmus).
 * Locator-backed wrappers end the message with " →", so titles read
 * `<business clause> → <selector tail>`; value/page receivers get no Playwright
 * tail, hence no delimiter.
 * Callers must not pass secrets in subjects or values (iron law 7); expected values
 * arrive as the caller's parameters, so a message can never smuggle a literal the
 * matcher doesn't assert (iron law 5).
 *
 * Contract (playbook §18): no extra `test.step` — the message-titled expect step IS
 * the step, so nesting is identical to a bare expect; locator/page wrappers delegate
 * the `Locator`/`Page` straight to native `expect` (web-first auto-retry and options
 * untouched; Playwright still appends its ` locator('…')` suffix after the message);
 * one wrapper per matcher actually used in the repo — extend by need (iron law 11).
 * Which call sites MUST use these wrappers is validation-methods §13's territory.
 */

/** Renders an expected value for a step title: strings quoted, arrays compact ("[] (empty)" when empty), regexes verbatim, objects as clipped single-line JSON. Never throws. */
function fmt(value: unknown): string {
  if (typeof value === 'string') return `"${value}"`;
  if (value instanceof RegExp) return String(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return '[] (empty)';
    return `[${value.map((entry) => fmt(entry)).join(', ')}]`;
  }
  if (value !== null && typeof value === 'object') {
    try {
      const json = JSON.stringify(value);
      return json.length > 120 ? `${json.slice(0, 120)}…` : json;
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/** Options accepted by the auto-retrying locator/page wrappers (passed through to the native matcher). */
interface RetryOptions {
  timeout?: number;
}

/** Asserts keyboard focus through the native web-first matcher. */
export async function expectToBeChecked(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to be checked →`, message => expect(locator, message).toBeChecked(options));
}

/** Asserts a control intersects the current viewport. */
export async function expectToBeInViewport(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to be in the viewport →`, message => expect(locator, message).toBeInViewport(options));
}

/** Options accepted by the text wrappers (passed through to the native matcher). */
interface TextOptions extends RetryOptions {
  useInnerText?: boolean;
  ignoreCase?: boolean;
}

/** Logs one assertion outcome. The trailing " →" only leads into Playwright's matcher message, so the console line drops it. */
function logAssertion(title: string, passed: boolean): void {
  const text = title.replace(/ →$/, '');
  if (!passed) Logger.error('Expect', `Failed: ${text}`);
  else if (infoEnabled(process.env.EXPECT_CONSOLE_LOGS, loggingDefaults.expects)) Logger.info('Expect', `Passed: ${text}`);
}

function runAssertion(title: string, check: (title: string) => void): void {
  try {
    check(title);
  } catch (error) {
    logAssertion(title, false);
    throw error;
  }
  logAssertion(title, true);
}

async function runAsyncAssertion(receiver: Locator | Page, title: string, check: (title: string) => Promise<void>, collection = false): Promise<void> {
  const target = 'page' in receiver ? receiver : undefined;
  const subject = target ? title.split(' →')[0] : 'Check the page URL';
  try {
    await check(title);
  } catch (error) {
    await captureUi('Assertion', subject, receiver, true, target, collection);
    logAssertion(title, false);
    throw error;
  }
  logAssertion(title, true);
  await captureUi('Assertion', subject, receiver, false);
}

///// Value assertions (synchronous — subject is an already-resolved value)

/** Asserts strict equality, titling the Allure step `Expect <subject> to be <expected>`. */
export function expectToBe<T>(subject: string, actual: T, expected: T): void {
  runAssertion(`Expect ${subject} to be ${fmt(expected)}`, title => expect(actual, title).toBe(expected));
}

/** Asserts strict inequality, titling the step `Expect <subject> not to be <unexpected>`. */
export function expectNotToBe<T>(subject: string, actual: T, unexpected: T): void {
  runAssertion(`Expect ${subject} not to be ${fmt(unexpected)}`, title => expect(actual, title).not.toBe(unexpected));
}

/** Asserts deep equality, titling the step `Expect <subject> to equal <expected>`. */
export function expectToEqual<T>(subject: string, actual: T, expected: T): void {
  // cast: Playwright's conditional matcher types can't resolve toEqual on an unconstrained generic receiver
  runAssertion(`Expect ${subject} to equal ${fmt(expected)}`, title => expect(actual as unknown, title).toEqual(expected));
}

/** Asserts the collection holds an entry deep-equal to the expected one — `Expect <subject> to contain an entry equal to <expected>`. */
export function expectToContainEqual<T>(subject: string, actual: T[], expectedEntry: T): void {
  runAssertion(`Expect ${subject} to contain an entry equal to ${fmt(expectedEntry)}`, title => expect(actual, title).toContainEqual(expectedEntry));
}

/** Asserts truthiness, titling the step `Expect <subject> to be present`. */
export function expectToBeTruthy(subject: string, actual: unknown): void {
  runAssertion(`Expect ${subject} to be present`, title => expect(actual, title).toBeTruthy());
}

/** Asserts the value is not undefined — `Expect <subject> to be defined`. */
export function expectToBeDefined(subject: string, actual: unknown): void {
  runAssertion(`Expect ${subject} to be defined`, title => expect(actual, title).toBeDefined());
}

/** Asserts the value is null — `Expect <subject> to be null`. */
export function expectToBeNull(subject: string, actual: unknown): void {
  runAssertion(`Expect ${subject} to be null`, title => expect(actual, title).toBeNull());
}

/** Asserts the value is not null — `Expect <subject> not to be null` (negation stated here: the message discards Playwright's `not` marker). */
export function expectNotToBeNull(subject: string, actual: unknown): void {
  runAssertion(`Expect ${subject} not to be null`, title => expect(actual, title).not.toBeNull());
}

/** Asserts actual > threshold — `Expect <subject> to be greater than <threshold>`. */
export function expectToBeGreaterThan(subject: string, actual: number, threshold: number): void {
  runAssertion(`Expect ${subject} to be greater than ${fmt(threshold)}`, title => expect(actual, title).toBeGreaterThan(threshold));
}

/** Asserts actual >= min — `Expect <subject> to be at least <min>`. */
export function expectToBeAtLeast(subject: string, actual: number, min: number): void {
  runAssertion(`Expect ${subject} to be at least ${fmt(min)}`, title => expect(actual, title).toBeGreaterThanOrEqual(min));
}

/** Asserts actual <= max — `Expect <subject> to be at most <max>`. */
export function expectToBeAtMost(subject: string, actual: number, max: number): void {
  runAssertion(`Expect ${subject} to be at most ${fmt(max)}`, title => expect(actual, title).toBeLessThanOrEqual(max));
}

/** Asserts numeric closeness — `Expect <subject> to be close to <expected>`; `numDigits` passes through to the matcher. */
export function expectToBeCloseTo(subject: string, actual: number, expected: number, numDigits?: number): void {
  runAssertion(`Expect ${subject} to be close to ${fmt(expected)}`, title => expect(actual, title).toBeCloseTo(expected, numDigits));
}

/** Asserts membership (array element or substring) — `Expect <subject> to contain <expected>`. */
export function expectToContain<T>(subject: string, actual: string | T[], expected: T): void {
  runAssertion(`Expect ${subject} to contain ${fmt(expected)}`, title => expect(actual, title).toContain(expected));
}

/** Asserts non-membership — `Expect <subject> not to contain <unexpected>`. */
export function expectNotToContain<T>(subject: string, actual: string | T[], unexpected: T): void {
  runAssertion(`Expect ${subject} not to contain ${fmt(unexpected)}`, title => expect(actual, title).not.toContain(unexpected));
}

/** Inverted membership — the element is the business subject, the allowed set the oracle: `Expect <subject> to be one of <allowed>`. */
export function expectToBeOneOf<T>(subject: string, element: T, allowed: T[]): void {
  runAssertion(`Expect ${subject} to be one of ${fmt(allowed)}`, title => expect(allowed, title).toContain(element));
}

/** Asserts collection/string length — `Expect <subject> to have <expected> <unit>(s)`; `unit` defaults to "item" (DB validations pass "row"). */
export function expectToHaveLength(subject: string, actual: string | unknown[], expected: number, unit: string = 'item'): void {
  runAssertion(`Expect ${subject} to have ${expected} ${unit}(s)`, title => expect(actual, title).toHaveLength(expected));
}

///// Web-first assertions (auto-retrying — subject is a live Locator/Page, passed straight through)

/** Auto-retrying exact-text assertion — `Expect <subject> to have text <expected> → …`. */
export async function expectToHaveText(
  subject: string,
  locator: Locator,
  expected: string | RegExp | (string | RegExp)[],
  options?: TextOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to have text ${fmt(expected)} →`, message => expect(locator, message).toHaveText(expected, options));
}

/** Auto-retrying contains-text assertion (composite elements only — validation-methods §5) — `Expect <subject> to contain text <expected> → …`. */
export async function expectToContainText(
  subject: string,
  locator: Locator,
  expected: string | RegExp | (string | RegExp)[],
  options?: TextOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to contain text ${fmt(expected)} →`, message => expect(locator, message).toContainText(expected, options));
}

/** Auto-retrying input-value assertion — `Expect <subject> to have value <expected> → …`. */
export async function expectToHaveValue(
  subject: string,
  locator: Locator,
  expected: string | RegExp,
  options?: RetryOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to have value ${fmt(expected)} →`, message => expect(locator, message).toHaveValue(expected, options));
}

/** Auto-retrying count assertion — `Expect <subject> to show <expected> <unit>(s) → …`; `unit` defaults to "item". */
export async function expectToHaveCount(
  subject: string,
  locator: Locator,
  expected: number,
  unit: string = 'item',
  options?: RetryOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to show ${expected} ${unit}(s) →`, message => expect(locator, message).toHaveCount(expected, options), true);
}

/**
 * Auto-retrying count-equality assertion against a second, independently-changing
 * locator — `Expect <subject> to show as many <unit>(s) as the reference set → …`.
 * Both counts are re-read together on every retry (unlike a plain `.count()` snapshot
 * compared against a fixed number), so it settles correctly even when the reference
 * locator itself is still catching up to an async reload.
 */
export async function expectToHaveMatchingCount(
  subject: string,
  locator: Locator,
  referenceLocator: Locator,
  unit: string = 'item',
  options?: RetryOptions,
): Promise<void> {
  const title = `Expect ${subject} to show as many ${unit}(s) as the reference set → ${locator.toString()} (reference: ${referenceLocator.toString()})`;
  await runAsyncAssertion(locator, title, message => expect.poll(
    async () => {
      const [actual, expected] = await Promise.all([locator.count(), referenceLocator.count()]);
      return actual === expected ? true : `${actual} of ${expected}`;
    },
    { message, ...options },
  ).toBe(true), true);
}

/** Auto-retrying negated count assertion — `Expect <subject> not to show <unexpected> <unit>(s) → …`. */
export async function expectNotToHaveCount(
  subject: string,
  locator: Locator,
  unexpected: number,
  unit: string = 'item',
  options?: RetryOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} not to show ${unexpected} ${unit}(s) →`, message => expect(locator, message).not.toHaveCount(unexpected, options), true);
}

/** Auto-retrying attribute assertion — `Expect <subject> to have <name> = <value> → …`. */
export async function expectToHaveAttribute(
  subject: string,
  locator: Locator,
  name: string,
  value: string | RegExp,
  options?: RetryOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to have ${name} = ${fmt(value)} →`, message => expect(locator, message).toHaveAttribute(name, value, options));
}

/** Auto-retrying CSS-property assertion — `Expect <subject> to have css <property> = <value> → …`. */
export async function expectToHaveCSS(
  subject: string,
  locator: Locator,
  property: string,
  value: string | RegExp,
  options?: RetryOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to have css ${property} = ${fmt(value)} →`, message => expect(locator, message).toHaveCSS(property, value, options));
}

/** Auto-retrying visibility assertion — `Expect <subject> to be visible → …`. */
export async function expectToBeVisible(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to be visible →`, message => expect(locator, message).toBeVisible(options));
}

/** Auto-retrying hidden-state assertion — `Expect <subject> to be hidden → …`. */
export async function expectToBeHidden(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to be hidden →`, message => expect(locator, message).toBeHidden(options));
}

/** Auto-retrying enabled-state assertion — `Expect <subject> to be enabled → …`. */
export async function expectToBeEnabled(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to be enabled →`, message => expect(locator, message).toBeEnabled(options));
}

/** Auto-retrying disabled-state assertion — `Expect <subject> to be disabled → …`. */
export async function expectToBeDisabled(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to be disabled →`, message => expect(locator, message).toBeDisabled(options));
}

/** Auto-retrying negated checked-state assertion — `Expect <subject> not to be checked → …` (negation stated here: the message discards Playwright's `not` marker). */
export async function expectNotToBeChecked(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} not to be checked →`, message => expect(locator, message).not.toBeChecked(options));
}

/** Auto-retrying negated editable-state assertion — `Expect <subject> not to be editable → …` (negation stated here: the message discards Playwright's `not` marker). Fails for either a `disabled` or a `readonly` element, so it proves "read-only/non-editable" without assuming which attribute the app uses. */
export async function expectNotToBeEditable(subject: string, locator: Locator, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} not to be editable →`, message => expect(locator, message).not.toBeEditable(options));
}

///// Secret-valued assertions (the expected value is a credential — asserted for real, never rendered in any title; iron law 7)

/** Auto-retrying contains-text assertion whose expected value is confidential — titled `Expect <subject> to contain the confidential expected text → …`; the matcher still receives and asserts the real value. */
export async function expectToContainSecretText(
  subject: string,
  locator: Locator,
  secretValue: string | RegExp,
  options?: TextOptions,
): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to contain the confidential expected text →`, message => expect(locator, message).toContainText(secretValue, options));
}

/** Compare the real input privately; native assertion diagnostics contain only Boolean outcomes. */
export async function expectToHaveSecretValue(
  subject: string,
  locator: Locator,
  secretValue: string | RegExp,
  options?: RetryOptions,
): Promise<void> {
  const title = `Expect ${subject} to have the confidential expected value →`;
  await runAsyncAssertion(locator, title, message => expect.poll(async () => {
    const actual = await locator.inputValue();
    return typeof secretValue === 'string' ? actual === secretValue : new RegExp(secretValue).test(actual);
  }, {
    ...options,
    timeout: options?.timeout ?? 30_000,
    intervals: [100, 250, 500, 1_000],
    message,
  }).toBe(true));
}

/** Auto-retrying page-URL assertion (arrival checks pass the page class's own `url` field) — `Expect the page URL to be <expected>`. */
export async function expectToHaveURL(page: Page, expected: string | RegExp, options?: RetryOptions): Promise<void> {
  await runAsyncAssertion(page, `Expect the page URL to be ${fmt(expected)}`, message => expect(page, message).toHaveURL(expected, options));
}

/** Compare every nonmissing attribute value without making collection order part of the oracle. */
export async function expectToHaveAttributeSet(subject: string, locator: Locator, attribute: string, expected: (string | null)[]): Promise<void> {
  const title = `Expect ${subject} to contain exactly ${fmt(expected)} →`;
  await runAsyncAssertion(locator, title, message => expect.poll(async () => {
    const values = await locator.evaluateAll((elements, name) => elements.map(element => element.getAttribute(name)), attribute);
    return values.length > 0 && values.every(value => value !== null && value.length > 0) ? values.sort() : null;
  }, {
    message,
  }).toEqual([...expected].sort()), true);
}

/** Allow integrated controls to share a border; keep their row clear of following content. */
export async function expectToBeAlignedBefore(
  subject: string, first: Locator, second: Locator, following: Locator,
): Promise<void> {
  const title = `Expect ${subject} to be aligned without covering following content →`;
  await runAsyncAssertion(first, title, message => expect.poll(async () => {
    const [left, right, next] = await Promise.all([first.boundingBox(), second.boundingBox(), following.boundingBox()]);
    return !!left && !!right && !!next
      && Math.abs(left.y + left.height / 2 - right.y - right.height / 2) < Math.min(left.height, right.height) / 4
      && Math.max(left.y + left.height, right.y + right.height) <= next.y;
  }, { message }).toBe(true));
}

/** Poll all matched boxes and their text, including items reached by vertical scrolling. */
export async function expectToFitViewportWidth(subject: string, locator: Locator): Promise<void> {
  const title = `Expect ${subject} to fit the viewport without clipping →`;
  await runAsyncAssertion(locator, title, message => expect.poll(() => locator.evaluateAll(elements => elements.length > 0 && elements.every(element => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.left >= 0 && box.right <= window.innerWidth
      && element.scrollWidth <= element.clientWidth && element.scrollHeight <= element.clientHeight;
  })), { message }).toBe(true), true);
}

export async function expectToHaveNoHorizontalOverflow(subject: string, page: Page): Promise<void> {
  const title = `Expect ${subject} to stay within the viewport horizontally`;
  await runAsyncAssertion(page, title, message => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), {
    message,
  }).toBe(true));
}

export async function expectToHaveScrolledFrom(subject: string, page: Page, previousY: number): Promise<void> {
  const title = `Expect ${subject} to scroll below position ${previousY}`;
  await runAsyncAssertion(page, title, message => expect.poll(() => page.evaluate(() => window.scrollY), {
    message,
  }).toBeGreaterThan(previousY));
}

export async function expectToShowPlaceholder(subject: string, locator: Locator): Promise<void> {
  const title = `Expect ${subject} to display its placeholder →`;
  await runAsyncAssertion(locator, title, message => expect.poll(() => locator.evaluate(element => element.matches(':placeholder-shown')), {
    message,
  }).toBe(true));
}

export async function expectNotToShowPlaceholder(subject: string, locator: Locator): Promise<void> {
  const title = `Expect ${subject} not to display its placeholder →`;
  await runAsyncAssertion(locator, title, message => expect.poll(() => locator.evaluate(element => element.matches(':placeholder-shown')), {
    message,
  }).toBe(false));
}

/** Nearby controls may share a border, as in an integrated input/action pair. */
export async function expectToBeAdjacent(subject: string, first: Locator, second: Locator): Promise<void> {
  const title = `Expect ${subject} to be next to each other →`;
  await runAsyncAssertion(first, title, message => expect.poll(async () => {
    const [left, right] = await Promise.all([first.boundingBox(), second.boundingBox()]);
    if (!left || !right) return false;
    const gap = Math.max(0, right.x - left.x - left.width, left.x - right.x - right.width);
    const overlap = Math.max(0, Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x));
    return Math.abs(left.y + left.height / 2 - right.y - right.height / 2) < Math.min(left.height, right.height) / 4
      && gap <= Math.max(left.height, right.height) && overlap <= Math.min(left.width, right.width) / 4;
  }, { message }).toBe(true));
}

/** Check every rendered control; vertical offscreen position is not CSS invisibility. */
export async function expectAllToBeVisibleAndEnabled(subject: string, locator: Locator): Promise<void> {
  await runAsyncAssertion(locator, `Expect ${subject} to contain at least one control →`, message => expect(locator, message).not.toHaveCount(0), true);
  for (const control of await locator.all()) {
    await runAsyncAssertion(control, `Expect every ${subject} to be visible →`, message => expect(control, message).toBeVisible());
    await runAsyncAssertion(control, `Expect every ${subject} to be enabled →`, message => expect(control, message).toBeEnabled());
  }
  const title = `Expect every ${subject} to accept pointer input →`;
  await runAsyncAssertion(locator, title, message => expect.poll(() => locator.evaluateAll(elements => elements.length > 0 && elements.every(element =>
    getComputedStyle(element).pointerEvents !== 'none',
  )), { message }).toBe(true), true);
}

/** Hit-test the currently reachable targets; page actions own all scrolling. */
export async function expectViewportTargetsToReceivePointer(subject: string, locator: Locator): Promise<void> {
  const title = `Expect reachable ${subject} to receive pointer input without obstruction →`;
  await runAsyncAssertion(locator, title, message => expect.poll(() => locator.evaluateAll(elements => {
    const targets = elements.map(element => {
      const box = element.getBoundingClientRect();
      return { element, x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }).filter(target => target.x >= 0 && target.x < innerWidth && target.y >= 0 && target.y < innerHeight);
    return targets.length > 0 && targets.every(target => {
      const hit = document.elementFromPoint(target.x, target.y);
      return !!hit && (hit === target.element || target.element.contains(hit));
    });
  }), { message }).toBe(true), true);
}
