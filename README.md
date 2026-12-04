<!-- Runbook skeleton — copy to README.md at the repo root and fill the placeholders (ships with the harness package). -->

# Playwright Harness POM Practice

Playwright/TypeScript POM test automation for **Automation Exercise**
(https://www.automationexercise.com), using harness 3.7.1. This README is the runbook: setup, how to run,
the env flags the framework consumes, and where every report lands.

## Setup

```bash
git clone https://github.com/MahmoudElSharkawy/Playwright-HarnessPOM-Practice.git
cd Playwright-HarnessPOM-Practice
npm ci                                # always via the lockfile — never per-package installs
npx playwright install --with-deps    # browsers (first time / CI)
```

Use Node 24. Destinations — application URLs, database servers — live in
`.harness/targets.json` (read by `src/config/targets.ts`). Copy `.env.example` to `.env`
(gitignored) and fill in the secrets — credentials and DB passwords come **only** from
environment variables, loaded by dotenv in `playwright.config.ts`. Never commit a
literal credential.

## Running tests

```bash
npx playwright test                                          # full run
npx playwright test tests/LoginTests.spec.ts                 # single spec
npx playwright test tests/RegistrationTests.spec.ts          # registration spec
npx playwright test tests/CheckoutTests.spec.ts              # checkout review spec
npx playwright test -g "TC116:"                             # filter by test case ID
npx playwright test --headed                                 # watch the browser
npx playwright test --project=chromium                       # one browser project
```

The suites cover registration, login/logout, product search, category/brand browsing and checkout review, with 54 cases across five specs.

## Environment flags

Playwright config, the utility facades, and the reporting lifecycle use these flags.

| Flag | Consumed by | Default | Effect |
|---|---|---|---|
| `AUTO_ALLURE_OPEN` | `src/utils/AllureReport.ts` | on (opt-out) | Set to `false` to skip auto-opening the generated Allure report after the run. |
| `HARNESS_ALLURE_HISTORY` | `src/utils/AllureReport.ts` and scoped harness commands | `reports/allure-history` | Select an older-HTML archive root under `reports/`, separate from current reports and raw results. |
| `ALLURE_ATTACH_VIDEO` | `src/utils/AllureReport.ts` | off (opt-in) | Set to `true` to include videos in Allure. Explicit reporter `attachVideo` overrides this flag; Playwright recording is independent. |
| `SCREENSHOT_MODE` | `playwright.config.ts` and UI utilities | `only-on-failure` | Use `on-expect` to include passing browser assertions or `always-on` to also include successful UI actions. |
| `SCREENSHOT_AREA` | `playwright.config.ts` and UI utilities | `viewport` | Use `full-page` for full-page screenshots. |
| `SCREENSHOT_ANNOTATED` | UI screenshot utilities | `true` | Set to `false` for plain images. |
| `UI_CONSOLE_LOGS` | `src/utils/UiActions.ts` | off (opt-in) | Set to `true` to log successful UI actions. |
| `EXPECT_CONSOLE_LOGS` | `src/utils/Expects.ts` | off (opt-in) | Set to `true` to log passing assertions. |
| `API_CONSOLE_LOGS` | `utils/ApiActions.ts` | off (opt-in) | Set to `true` to mirror every API request/response to the console (report attachments are always written). |
| `DB_CONSOLE_LOGS` | `utils/DbActions.ts` | off (opt-in) | Set to `true` to mirror every SQL query/result to the console (report attachments are always written). |

Inline screenshots use the shared `startUiScreenshotTiming` hook at the start of each spec's `beforeEach` lifecycle. Allure adds captions to its own copies of native failure images.

PowerShell sets these as `$env:AUTO_ALLURE_OPEN='false'`; bash inline as
`AUTO_ALLURE_OPEN=false npx playwright test`.

**CI runs** must stay headless and non-interactive: set `CI=true`
(disables desktop behavior and enables retries/`forbidOnly` in the config),
`AUTO_ALLURE_OPEN=false`, and `PW_TEST_HTML_REPORT_OPEN=never` (suppresses the
HTML reporter's `open: 'always'` server), as the harness package's optional
CI templates demonstrate.

```bash
CI=true AUTO_ALLURE_OPEN=false PW_TEST_HTML_REPORT_OPEN=never npx playwright test --project=chromium
```

## GitHub Actions

[The workflow](.github/workflows/playwright.yml) runs the full configured suite with
`npm test` on pull requests targeting `main`, pushes to `main`, and manual dispatch.
It installs Node 24, locked dependencies and Chromium on an Ubuntu runner.
The existing CI configuration uses one worker and two retries.

Every completed test run uploads the `playwright-report` folder artifact, including
its supporting screenshot/video/trace assets, and the current `allure-report.html`
file, retained for 30 days. The Allure file is copied from
`reports/allure-report/index.html` and uploaded with `archive: false`, preserving
the standalone download. Both uploads run after test failures, while the job keeps
the failed test outcome. A missing report fails its preparation/upload. Extract the
Playwright artifact and open `index.html`; open the Allure HTML directly. CI uploads
neither Allure history nor raw results. Allure uses its existing single-file
configuration and is generated after native reporters flush.
The current public QA target and disposable test accounts require no repository secrets.

This executes the 54 automated cases. Story 91 adds TC174–TC180. TC181 is not
automated: a review of the application's own scripts and styles and a runtime probe under
normal and throttled network found no in-page loading indicator on the way to checkout,
but a transient indicator cannot be observed formally, so the case stays unresolved. Its
original expectation is retained in `.harness/sources/ado-story-91.json`; the case owner
decides whether to revise or retire it, including whether a browser-native loading
indicator would count.
The fifteen unresolved story 87
cases remain documented in [the status table](docs/story-87-status.md); they are not
included as passing automation. TC126 has a known QA behavior mismatch, so a full run
may fail while still providing both report artifacts.

## Report locations

One run produces (mirrors the `reporter` array in `playwright.config.ts`):

| Report | Location | Produced by |
|---|---|---|
| Console list | terminal output | `list` reporter |
| Playwright HTML report | `reports/playwright-report/` | `html` reporter (`open: 'always'` locally) |
| Allure raw results | `reports/allure-results/` (explicit `resultsDir`; `outputFolder` is unsupported) | `src/utils/AllureReport.ts`, extending `allure-playwright` |
| Current Allure 3 single-file HTML | `reports/allure-report/index.html` — latest completed invocation | Maintained harness generator, after all reporters flush |
| Older Allure HTML | `reports/allure-history/<timestamp>[-NNN].html` — previous current HTML, archived after its replacement completes | Maintained harness generator |
| Preserved Allure run evidence | `.harness/runs/allure/<timestamp>[-NNN]/`: native HTML, `run.json`, `allure-results/`, `capture.json`, `generation.json` | Maintained harness capture and generator |
| JSON results | `reports/json-report/test-results.json` | `json` reporter |
| JUnit XML (CI Tests tab) | `reports/junit/results.xml` | `junit` reporter |
| CTRF JSON | `ctrf/ctrf-report.json` | `playwright-ctrf-json-reporter` |

New timestamps use UTC `YYYY-MM-DD_HH-mm-ssZ`, with numeric suffixes for collisions.
Existing 3.7.0 report folders, captures and `latest.html` links remain readable.
New history entries contain older HTML files only. Failed generation preserves the
current report. `ALLURE_HISTORY` and `keepHistory` are obsolete. To disable
optional Allure output, remove its reporter or omit verification's `--allure`.
For `generate-allure --input`, pass the exact recording directory returned by capture
or verification rather than deriving it from a verification ID.

> **Keep this table honest:** any reporter or path change in
> `playwright.config.ts` lands in lockstep — same MR — across the config,
> `global-setup.ts`/`src/utils/AllureReport.ts`, this table, and the CI artifact steps
> (design-conventions, *Report output contract*).

The report generator is pinned to `allure` 3.19.1 and configured in `allurerc.json`.
It runs on Node, without Java. Tests and action methods retain their existing
`allure-js-commons` calls. The report keeps epic/feature/story grouping, embedded
attachments and the existing output paths. Generation occurs in the reporter's
`onExit`, not `globalTeardown`, so environment details and results have finished
writing. Keep this reporter before the HTML viewer, which can hold its exit hook
open in a local terminal. It cannot override native test outcomes. The generated HTML blocks
outbound requests, including the upstream template's analytics script.
