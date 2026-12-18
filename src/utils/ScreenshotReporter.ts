import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import type { FullConfig, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import type { ScreenshotSettings } from '../config/reporting';
import { annotateScreenshot } from './ScreenshotImage';

/** Return annotated attachment copies for Allure. Native reporters keep their original paths. */
export function annotateNativeFailureScreenshots(
  attachments: TestResult['attachments'],
  settings: ScreenshotSettings | undefined,
  configFile: string | undefined,
): TestResult['attachments'] {
  if (!settings?.annotated) return attachments;
  return attachments.map(image => {
    if (image.name !== 'screenshot' || image.contentType !== 'image/png' || !image.path ||
        !/^test-failed-\d+\.png$/.test(basename(image.path))) return image;
    try {
      const original = readFileSync(image.path);
      const annotated = annotateScreenshot(original, 'End of test · Test failed', configFile);
      return annotated === original ? image : { name: image.name, contentType: image.contentType, body: annotated };
    } catch {
      return image;
    }
  });
}

/** Supplies annotated copies when the harness loads this file as a Playwright reporter. */
export default class ScreenshotReporter implements Reporter {
  private config?: FullConfig;

  onBegin(config: FullConfig): void {
    this.config = config;
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const settings = test.parent.project()?.metadata.screenshots ?? this.config?.metadata.screenshots;
    result.attachments = annotateNativeFailureScreenshots(result.attachments, settings, this.config?.configFile);
  }

  printsToStdio(): boolean {
    return false;
  }
}
