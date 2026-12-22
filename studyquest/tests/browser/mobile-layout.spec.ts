import { test, expect, type Page } from '@playwright/test';

async function demoTeacher(page: Page) {
  await page.route('**/legacy/demo-guard.js', async (route) => {
    const response = await route.fetch();
    // Isolated original-engine fixture only; never authenticates with live Firebase.
    const body = (await response.text()).replace(
      'var session = new Map();',
      'memory.delete("terdu_student"); var session = new Map(); session.set("terdu_tc","1");',
    );
    await route.fulfill({ response, body });
  });
  await page.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
}

for (const width of [320, 390, 768, 1280]) {
  test(`teacher action labels remain readable at ${width}px without letter columns`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await demoTeacher(page);
    await page.goto('/#admin/site');
    await page.getByRole('button', { name: 'Kurs muharriri', exact: true }).click();
    await page.getByRole('button', { name: 'Kursni boshqarish', exact: true }).click();
    await expect(page.locator('.native-document #rtCsv')).toBeAttached();
    await page.locator('.native-document .rt-tab[data-p="tc"]').click();
    const actions = page.locator('.native-document .rt-tc-common button');
    await expect(actions.first()).toBeVisible();
    expect(await actions.count()).toBeGreaterThanOrEqual(5);
    const issues = await actions.evaluateAll((buttons) => {
      const failures: string[] = [];
      for (const button of buttons) {
        const bounds = button.getBoundingClientRect();
        if (bounds.width < 75 || bounds.height > 110 || button.scrollWidth > button.clientWidth + 2)
          failures.push('Clipped or excessively narrow control: ' + button.textContent);
        const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          for (const word of (node.textContent || '').matchAll(/[\p{L}'’ʻʼ]{5,}/gu)) {
            const range = document.createRange();
            range.setStart(node, word.index!);
            range.setEnd(node, word.index! + word[0].length);
            const lines = new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top)));
            if (lines.size > 1) failures.push('Word split into several lines: ' + word[0]);
          }
        }
      }
      return failures;
    });
    expect(issues).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    if (width === 390) {
      await actions.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: 'tests/artifacts/teacher-actions-mobile.png', fullPage: true });
    }
    // The controls still switch real original-engine panels after reflow.
    await page.locator('.native-document .rt-stab[data-p="ann"]').click();
    await expect(page.locator('.native-document .rt-tcpane[data-p="ann"]')).toBeVisible();
    await expect(page.locator('.native-document .rt-tcpane[data-p="stu"]')).not.toBeVisible();
  });

  test(`main pages fit ${width}px with long student names`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
    const original = (await (await page.request.get('/api/platform')).json()).user;
    const profile = async (name: string) => {
      const response = await page.request.post('/api/platform', {
        data: {
          action: 'profile',
          input: { name, leaderboardVisible: original.leaderboardVisible },
        },
      });
      expect(response.ok()).toBe(true);
    };
    await profile('Muhammadzokir Abdurahmonov Isfandiyor Sayfiddinov');
    try {
      for (const route of [
        'home',
        'courses',
        'course/tad-asoslari',
        'arena',
        'ranking',
        'library',
        'services',
        'badges',
        'profile',
        'admin',
      ]) {
        await page.goto('/#' + route);
        await expect(page.locator('.app-main')).toBeVisible();
        await expect(page.locator('.skeleton')).toHaveCount(0);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          route,
        ).toBe(true);
        const clipped = await page
          .locator('.page-heading button, .filter-row button')
          .evaluateAll((buttons) =>
            buttons.filter((n) => n.scrollWidth > n.clientWidth + 2).map((n) => n.textContent),
          );
        expect(clipped, route).toEqual([]);
      }
    } finally {
      // Only the isolated local demo profile changes, and its original value is restored.
      await profile(original.name);
    }
  });
}

test('home cards stay inside a phone screen with enlarged text and long unbroken words', async ({
  browser,
}) => {
  for (const id of ['demo-admin', 'demo-student'])
    for (const width of [360, 412]) {
      const page = await (
        await browser.newContext({
          viewport: { width, height: 860 },
          isMobile: true,
          hasTouch: true,
        })
      ).newPage();
      await page.request.post('/api/auth/demo', { data: { id } });
      await page.goto('/#home');
      await expect(page.locator('.dashboard-main')).toBeVisible();
      await expect(page.locator('.skeleton')).toHaveCount(0);
      const result = await page.evaluate(() => {
        // Android'dagi «shrift o‘lchami» sozlamasiga o‘xshab barcha yozuvlar 1,3 marta kattalashtiriladi,
        // har bir matnga esa bo‘sh joysiz uzun so‘z qo‘shiladi.
        const all = [...document.querySelectorAll<HTMLElement>('.app-main *')];
        const sizes = all.map((e) => parseFloat(getComputedStyle(e).fontSize));
        all.forEach((e, i) => (e.style.fontSize = sizes[i] * 1.3 + 'px'));
        const walker = document.createTreeWalker(document.querySelector('.dashboard-grid')!, 4);
        for (let n = walker.nextNode(); n; n = walker.nextNode())
          if ((n.nodeValue || '').trim().length > 2)
            n.nodeValue += 'Mahsulotnikamxarajatbilansinash';
        const main = document.querySelector('.dashboard-main')!.getBoundingClientRect();
        const nav = document.querySelector('.bottom-nav')!.getBoundingClientRect();
        return {
          page: document.documentElement.scrollWidth,
          main: Math.round(main.right),
          navBottom: Math.round(nav.bottom),
        };
      });
      expect(result.page, `${id} ${width}`).toBeLessThanOrEqual(width);
      expect(result.main, `${id} ${width}`).toBeLessThanOrEqual(width);
      // The fixed bottom menu stays on screen (an overflowing page pushes it out of view on Android).
      expect(result.navBottom, `${id} ${width}`).toBeLessThanOrEqual(860);
      await page.context().close();
    }
});
