import { expect, test } from '@playwright/test';
import { de } from '../../src/i18n/de';
import { EARLY_BIRD_END, isEarlyBirdActive } from '../../src/lib/earlyBird';

// Early-Bird-Hinweis auf Premium- und Startseite: nur bis zum Ende des Angebots, zur selben Zeit wie im Bot.

test('Angebot endet am 30.11.2026 um 23:59 Uhr deutscher Zeit (wie EARLY_BIRD_END im Bot)', () => {
  expect(EARLY_BIRD_END.toISOString()).toBe('2026-11-30T22:59:00.000Z');
  expect(isEarlyBirdActive(new Date('2026-11-30T22:58:59Z'))).toBe(true);
  expect(isEarlyBirdActive(new Date('2026-11-30T22:59:00Z'))).toBe(false);
  expect(isEarlyBirdActive(new Date('2026-12-01T10:00:00Z'))).toBe(false);
});

for (const path of ['/de/premium/', '/de/']) {
  test(`${path}: Hinweis nur, solange das Angebot läuft`, async ({ page }) => {
    await page.goto(path);
    const badge = page.locator('[data-early-bird]');
    // Der Server rechnet mit seiner Uhr — vor dem Ende sichtbar, danach weg
    if (isEarlyBirdActive()) {
      await expect(badge).toHaveCount(1);
      await expect(badge).toContainText(de.premium.earlyBirdBadge);
    } else {
      await expect(badge).toHaveCount(0);
      await expect(page.locator('body')).not.toContainText('Early-Bird');
    }
  });
}
