import { expect, test, type Page } from '@playwright/test';
import { de } from '../../src/i18n/de';
import { en } from '../../src/i18n/en';

// Hero: Text für Streamer und das Discord-Fenster. Von selbst wechselt es zwischen Live-Alerts, Level-Ups und Mod-Log,
// die übrigen Kanäle (Rollen, Giveaway, Willkommen, Ticket) sind zum Entdecken.
// Uhr per page.clock, damit automatischer Wechsel und Kategorie-Wechsel ohne echtes Warten prüfbar sind.
// Die Uhr wird nach dem Laden angehalten: sonst läuft sie während der Playwright-Wartezeiten weiter.
// Wartezeiten bewusst kein Vielfaches von 3 × 6 s – sonst stünde nach einer Runde wieder dieselbe Szene da.

const mockup = (page: Page) => page.locator('[data-hero-mockup]');
const tab = (page: Page, key: string) => page.locator(`[data-hero-tab="${key}"]`);
const scene = (page: Page, key: string) => page.locator(`[data-hero-scene="${key}"]`);

const SCENES = ['roles', 'giveaway', 'live', 'welcome', 'levelups', 'ticket', 'modlog'];   // Reihenfolge der Kanalliste

async function expectScene(page: Page, key: string) {
  for (const other of SCENES) {
    if (other === key) {
      await expect(scene(page, other)).toBeVisible();
      await expect(tab(page, other)).toHaveAttribute('aria-selected', 'true');
    } else {
      await expect(scene(page, other)).toBeHidden();
      await expect(tab(page, other)).toHaveAttribute('aria-selected', 'false');
    }
  }
}

async function openWithClock(page: Page, path = '/de/') {
  const start = Date.now();
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 60_000);   // vor dem Laden anhalten: Timer laufen nur noch per runFor
  await page.goto(path);
  await mockup(page).scrollIntoViewIfNeeded();
  // Die Seite startet ihre Timer erst, wenn der Browser das Fenster als sichtbar meldet. Unter Last kam das manchmal
  // erst nach dem ersten runFor, dann lief nichts.
  await mockup(page).evaluate((el) => new Promise<void>((resolve) => {
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      resolve();
    }, { threshold: 0.4 }).observe(el);
  }));
}

test.describe('Hero-Text', () => {
  for (const [path, t] of [['/de/', de], ['/en/', en]] as const) {
    test(`Streamer-Fokus und ehrliche Aussagen auf ${path}`, async ({ page }) => {
      await page.goto(path);
      const hero = page.locator('section').first();
      await expect(hero.locator('h1')).toHaveText(`${t.hero.titleLine1} ${t.hero.titleHighlight}`);
      await expect(hero.getByText(t.hero.subtitle)).toBeVisible();
      for (const word of ['Twitch', 'Kick', 'YouTube']) expect(t.hero.subtitle).toContain(word);
      const text = await hero.innerText();
      expect(text).not.toMatch(/Paywall/i);
      expect(text).not.toContain('100%');
    });
  }
});

test.describe('Hero-Mockup', () => {
  test('startet mit dem Live-Alert, Klick zeigt die anderen Kanäle', async ({ page }) => {
    await page.goto('/de/');
    await expectScene(page, 'live');
    await expect(scene(page, 'live')).toContainText(de.hero.mockup.liveTitle);

    await tab(page, 'modlog').click();
    await expectScene(page, 'modlog');
    await expect(scene(page, 'modlog')).toContainText(de.hero.mockup.automodTitle);
    await expect(scene(page, 'modlog')).toContainText(de.hero.mockup.escalationStep);

    await tab(page, 'levelups').click();
    await expectScene(page, 'levelups');
    const card = scene(page, 'levelups').getByRole('img', { name: de.hero.mockup.rankAlt });
    await expect(card).toBeVisible();
    await expect.poll(() => card.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1200);

    // Reihenfolge: zwei ältere Nachrichten, das Level-Up von Nexus, Leas Reaktion, dann /rank
    const m = de.hero.mockup;
    await expect(scene(page, 'levelups').locator(':scope > div'))
      .toContainText([m.historyLevelUps1, m.historyLevelUps2, m.levelUpTitle, m.memberMessage, m.rankUsed]);
  });

  test('Nexus erscheint mit dem echten Logo als Avatar', async ({ page }) => {
    await page.goto('/de/');
    for (const key of SCENES) {
      await tab(page, key).click();
      const avatars = scene(page, key).locator('[data-hero-bot-avatar]:visible');   // die Giveaway-Antwort kommt erst auf Klick
      await expect(avatars.first()).toBeVisible();
      for (const avatar of await avatars.all()) {
        await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(80);
      }
    }
  });

  test('Stream-Vorschau lädt aus einer der beiden Größen', async ({ page }) => {
    await page.goto('/de/');
    const preview = scene(page, 'live').getByRole('img', { name: de.hero.mockup.previewAlt });
    await preview.scrollIntoViewIfNeeded();
    await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    const file = await preview.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).pathname);
    expect(['/hero-stream-preview-480.webp', '/hero-stream-preview.webp']).toContain(file);
    for (const path of ['/hero-stream-preview.webp', '/hero-stream-preview-480.webp']) {
      const res = await page.request.get(path);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toContain('image/webp');
    }
  });

  test('Kanäle sind per Tastatur bedienbar', async ({ page }) => {
    await page.goto('/de/');
    await tab(page, 'live').focus();
    await page.keyboard.press('ArrowDown');
    await expectScene(page, 'welcome');
    await expect(tab(page, 'welcome')).toBeFocused();
    await expect(tab(page, 'welcome')).toHaveAttribute('tabindex', '0');
    await expect(tab(page, 'live')).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('End');
    await expectScene(page, 'modlog');
    await page.keyboard.press('ArrowRight');   // springt zurück zum Anfang
    await expectScene(page, 'roles');
  });

  test('wechselt alle 6 s von selbst, nach einem Klick nicht mehr', async ({ page }) => {
    await openWithClock(page);
    await page.mouse.move(0, 0);   // nicht über dem Fenster
    await page.clock.runFor(6_100);
    await expectScene(page, 'levelups');
    await page.clock.runFor(6_000);
    await expectScene(page, 'modlog');
    await page.clock.runFor(6_000);
    await expectScene(page, 'live');   // die übrigen Kanäle gibt es nur auf Klick

    await tab(page, 'live').click();
    await page.mouse.move(0, 0);
    await page.clock.runFor(7_000);
    await expectScene(page, 'live');
    await page.clock.runFor(7_000);
    await expectScene(page, 'live');
  });

  test('pausiert, solange die Maus über dem Fenster ist', async ({ page, isMobile }) => {
    test.skip(isMobile, 'kein Mauszeiger');
    await openWithClock(page);
    await mockup(page).hover({ position: { x: 600, y: 300 } });
    await page.clock.runFor(7_000);
    await expectScene(page, 'live');
    await page.mouse.move(0, 0);
    await page.clock.runFor(6_100);
    await expectScene(page, 'levelups');
  });

  test('der Knopf hält den Wechsel an und setzt ihn fort', async ({ page }) => {
    await openWithClock(page);
    const button = page.locator('[data-hero-auto]');
    await expect(button).toHaveAccessibleName(de.hero.mockup.autoPause);
    // dispatchEvent statt click(): das scrollt die Seite, und außerhalb des Bilds ruht der Wechsel ohnehin
    await button.dispatchEvent('click');
    await expect(button).toHaveAccessibleName(de.hero.mockup.autoPlay);
    await page.clock.runFor(13_000);
    await expectScene(page, 'live');

    await button.dispatchEvent('click');
    await expect(button).toHaveAccessibleName(de.hero.mockup.autoPause);
    await page.clock.runFor(6_100);
    await expectScene(page, 'levelups');

    await tab(page, 'live').click();   // eigene Auswahl hält ebenfalls an
    await expect(button).toHaveAccessibleName(de.hero.mockup.autoPlay);
  });

  test('Kanalkopf und Eingabefeld gehören zum gewählten Kanal', async ({ page, isMobile }) => {
    await page.goto('/de/');
    const m = de.hero.mockup;
    const header = page.locator('[data-hero-channel]');
    await expect(header).toBeVisible({ visible: !isMobile });   // am Handy bleibt das Fenster kompakt
    for (const [key, channel, topic] of [
      ['live', m.channelLive, m.topicLive], ['levelups', m.channelLevelUps, m.topicLevelUps], ['modlog', m.channelModLog, m.topicModLog],
      ['roles', m.channelRules, m.roles.topic], ['welcome', '💬-chat', m.welcome.topic], ['giveaway', m.channelNews, m.giveaway.topic], ['ticket', 'support-0048', m.ticket.topic],
    ]) {
      await tab(page, key).click();
      await expect(header).toHaveText(channel);
      await expect(page.locator('[data-hero-topic]')).toHaveText(topic);
      await expect(page.locator('[data-hero-message-to]')).toHaveText(m.messageTo.replace('{channel}', channel));
    }
  });

  test('jeder Textkanal ist klickbar, die Deko bleibt für Screenreader stumm', async ({ page }) => {
    await page.goto('/de/');
    await expect(mockup(page).getByRole('tab')).toHaveCount(SCENES.length);
    await expect(mockup(page).locator('[aria-hidden="true"]').getByText(de.hero.mockup.channelVoice, { exact: true })).toHaveCount(1);
    await expect(page.locator('[data-hero-members]')).toHaveAttribute('aria-hidden', 'true');
  });

  test('Nexus trägt in der Mitgliederliste dieselbe Kennzeichnung wie im Chat', async ({ page }) => {
    await page.goto('/de/');
    const chat = await scene(page, 'live').locator('[data-app-tag]').evaluate((el) => el.outerHTML);
    expect(await page.locator('[data-hero-members] [data-app-tag]').evaluate((el) => el.outerHTML)).toBe(chat);
    // Auch der Name hat überall dieselbe Farbe (Rollenfarbe #00F5D4), auch in der Setup-Nachricht weiter unten
    const names = await page.locator('[data-app-tag]').evaluateAll((tags) => tags.map((tag) => getComputedStyle(tag.previousElementSibling!).color));
    expect(names.length).toBeGreaterThan(5);
    expect(new Set(names)).toEqual(new Set(['rgb(0, 245, 212)']));
  });

  test('Giveaway: teilnehmen, noch mal klicken, Teilnahme zurückziehen', async ({ page }) => {
    await page.goto('/de/');
    const g = de.hero.mockup.giveaway;
    await tab(page, 'giveaway').click();
    const join = page.locator('[data-giveaway-join]');
    const leave = page.locator('[data-giveaway-leave]');
    const reply = page.locator('[data-giveaway-text]');
    await expect(join).toContainText(`${g.join} (128)`);
    await expect(reply).toBeHidden();

    await join.click();
    await expect(join).toContainText('(129)');
    await expect(reply).toHaveText(g.joined);
    await expect.poll(() => page.locator('[data-giveaway-reply] img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(80);
    await expect(leave).toBeHidden();

    await join.click();
    await expect(join).toContainText('(129)');
    await expect(reply).toHaveText(g.alreadyJoined);

    await leave.click();
    await expect(join).toContainText('(128)');
    await expect(reply).toHaveText(g.left.replace('{button}', g.join));
    await expect(leave).toBeHidden();
    await expect(join).toBeFocused();
  });

  test('Reaction Roles: Emoji gibt die Rolle, mit „Stream-Ping“ wird man in #live erwähnt', async ({ page }) => {
    await page.goto('/de/');
    await tab(page, 'roles').click();
    const role = (key: string) => page.locator(`[data-hero-role="${key}"]`);
    const chip = (key: string) => page.locator(`[data-hero-role-chip="${key}"]`);
    const badge = page.locator('[data-hero-ping]');
    const highlight = () => scene(page, 'live').evaluate((el) => getComputedStyle(el, '::before').content !== 'none');
    await expect(page.getByText(de.hero.mockup.roles.none)).toBeVisible();

    await role('player').click();
    await expect(chip('player')).toBeVisible();
    await expect(page.getByText(de.hero.mockup.roles.none)).toBeHidden();
    await expect(badge).toBeHidden();   // nur „Stream-Ping“ pingt

    await role('ping').click();
    await expect(role('ping')).toHaveAttribute('aria-pressed', 'true');
    await expect(role('ping')).toContainText('215');
    await expect(chip('ping')).toHaveText('Stream-Ping');
    await expect(badge).toBeInViewport();
    await tab(page, 'live').click();
    await expect(badge).toBeHidden();   // gelesen
    expect(await highlight()).toBe(true);

    await tab(page, 'roles').click();
    await role('ping').click();   // zweiter Klick nimmt die Rolle wieder weg
    await expect(role('ping')).toHaveAttribute('aria-pressed', 'false');
    await expect(role('ping')).toContainText('214');
    await expect(chip('ping')).toBeHidden();
    await expect(badge).toBeHidden();
    expect(await highlight()).toBe(false);
  });

  test('Handy: Hauptkanäle stehen vorn, ein Pfeil zeigt weitere an', async ({ page, isMobile }) => {
    test.skip(!isMobile);
    await page.goto('/de/');
    const left = async (key: string) => (await tab(page, key).boundingBox())!.x;
    const visual = await Promise.all(['live', 'levelups', 'modlog', 'roles', 'giveaway', 'welcome', 'ticket'].map(left));
    expect(visual).toEqual([...visual].sort((a, b) => a - b));

    const bar = page.locator('.hero-tabs');
    await expect(bar).toHaveAttribute('data-more');
    await tab(page, 'ticket').click();
    await expectScene(page, 'ticket');
    await expect(bar).not.toHaveAttribute('data-more');
    await expect(tab(page, 'ticket')).toBeInViewport({ ratio: 1 });
  });

  test('Kategorie und Vorschaubild im Live-Alert aktualisieren sich', async ({ page }) => {
    await openWithClock(page);
    const category = scene(page, 'live').locator('[data-hero-category]');
    const edited = scene(page, 'live').locator('[data-hero-edited]');
    const game = scene(page, 'live').locator('[data-hero-preview-after]');
    await expect(category).toHaveText(de.hero.mockup.categoryBefore);
    await expect(edited).toBeHidden();
    await expect(game).toHaveCSS('opacity', '0');   // darunter: Just Chatting
    await page.clock.runFor(3_100);
    await expect(category).toHaveText(de.hero.mockup.categoryAfter);
    await expect(edited).toBeVisible();
    await expect(game).toHaveCSS('opacity', '1');

    // Szene erneut öffnen: beginnt wieder mit Just Chatting
    await tab(page, 'modlog').click();
    await tab(page, 'live').click();
    await expect(category).toHaveText(de.hero.mockup.categoryBefore);
    await expect(game).toHaveCSS('opacity', '0');
  });

  test('Vor dem Hinscrollen steht schon Just Chatting da', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 300 });   // Mockup liegt unter dem sichtbaren Bereich
    await page.goto('/de/');
    await expect(scene(page, 'live').locator('[data-hero-category]')).toHaveText(de.hero.mockup.categoryBefore);
    await expect(scene(page, 'live').locator('[data-hero-preview-after]')).toHaveCSS('opacity', '0');
  });

  test('Bilder der Streamerin laden: Profilbild und Just Chatting', async ({ page }) => {
    await page.goto('/de/');
    const width = (selector: string) => scene(page, 'live').locator(selector)
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth);
    await scene(page, 'live').locator('[data-hero-preview-before]').scrollIntoViewIfNeeded();
    await expect.poll(() => width('[data-hero-streamer-avatar]')).toBe(160);
    await expect.poll(() => width('[data-hero-preview-before]')).toBeGreaterThan(0);
    for (const path of ['/hero-stream-preview-chat.webp', '/hero-stream-preview-chat-480.webp']) {
      const res = await page.request.get(path);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toContain('image/webp');
    }
  });

  test('reduzierte Bewegung: kein automatischer Wechsel, Kategorie gleich im Endstand', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openWithClock(page);
    await page.mouse.move(0, 0);
    await expect(page.locator('[data-hero-auto]')).toBeHidden();   // es wechselt nichts, also nichts anzuhalten
    await expect(page.locator('main .reveal-on-scroll').last()).toHaveCSS('opacity', '1');   // kein Einblenden
    await expect(scene(page, 'live').locator('[data-hero-category]')).toHaveText(de.hero.mockup.categoryAfter);
    await expect(scene(page, 'live').locator('[data-hero-edited]')).toBeVisible();
    await expect(scene(page, 'live').locator('[data-hero-preview-after]')).toHaveCSS('opacity', '1');
    await page.clock.runFor(7_000);
    await expectScene(page, 'live');
    await tab(page, 'levelups').click();
    await expectScene(page, 'levelups');
  });

  test('Szenenwechsel ändert die Höhe nicht, kein waagrechtes Scrollen', async ({ page }) => {
    await page.goto('/de/');
    const heights: number[] = [];
    for (const key of SCENES) {
      await tab(page, key).click();
      await expectScene(page, key);
      if (key === 'roles') for (const role of await page.locator('[data-hero-role]').all()) await role.click();   // alle Rollen
      if (key === 'giveaway') for (let i = 0; i < 2; i++) await page.locator('[data-giveaway-join]').click();   // längste Antwort
      heights.push(Math.round((await mockup(page).boundingBox())!.height));
    }
    expect(new Set(heights).size).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test('englische Seite zeigt die englischen Bot-Texte', async ({ page }) => {
    await page.goto('/en/');
    await expect(scene(page, 'live')).toContainText(en.hero.mockup.liveTitle);
    await tab(page, 'modlog').click();
    await expect(scene(page, 'modlog')).toContainText(en.hero.mockup.automodTitle);
  });
});

test.describe('Hero ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  // Das Einblenden beim Scrollen macht ein Script: ohne JavaScript war die Startseite früher leer
  test('alle Abschnitte sind sichtbar', async ({ page }) => {
    await page.goto('/de/');
    const opacities = await page.locator('main .reveal-on-scroll').evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
    expect(new Set(opacities)).toEqual(new Set(['1']));
  });

  test('Live-Szene ist sichtbar, die anderen nicht', async ({ page }) => {
    await page.goto('/de/');
    await expect(scene(page, 'live')).toBeVisible();
    await expect(scene(page, 'live').locator('[data-hero-category]')).toHaveText(de.hero.mockup.categoryAfter);
    await expect(scene(page, 'live').locator('[data-hero-preview-after]')).toHaveCSS('opacity', '1');
    await expect(scene(page, 'modlog')).toBeHidden();
    await expect(scene(page, 'levelups')).toBeHidden();
  });
});

test.describe('Vorschaubild (OG) je Sprache', () => {
  for (const [path, file] of [
    ['/de/', '/og-image.png'], ['/en/', '/og-image-en.png'], ['/es/', '/og-image-es.png'], ['/pt/', '/og-image-pt.png'],
  ] as const) {
    test(`${path} verweist auf ${file}, das Bild existiert`, async ({ page, request }) => {
      await page.goto(path);
      for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
        const url = await page.locator(selector).getAttribute('content');
        expect(new URL(url!).pathname).toBe(file);
      }
      const res = await request.get(file);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toContain('image/png');
      // Breite und Höhe stehen im PNG-Kopf ab Byte 16; andere Maße schneiden Discord und Co. zu
      const png = await res.body();
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    });
  }
});
