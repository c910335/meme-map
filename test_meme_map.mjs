import { chromium } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';

const DEFAULT_PORT = 4173;
const TARGET_URL = process.env.TEST_URL || `http://127.0.0.1:${DEFAULT_PORT}/`;

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // keep waiting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function ensureServer() {
  if (await waitForServer(TARGET_URL, 1500)) {
    return { server: null, url: TARGET_URL };
  }
  console.log(`🔧 Starting Vite preview server on ${TARGET_URL} ...`);
  const viteBin = path.resolve('./node_modules/.bin/vite');
  const server = spawn(viteBin, ['preview', '--host', '127.0.0.1', '--port', String(DEFAULT_PORT)], {
    stdio: 'pipe',
  });
  const ready = await waitForServer(TARGET_URL, 15000);
  if (!ready) {
    server.kill('SIGTERM');
    throw new Error(`Failed to start Vite preview server at ${TARGET_URL}`);
  }
  return { server, url: TARGET_URL };
}

function boxesOverlap(a, b) {
  if (!a || !b) return false;
  const overlapX = !(a.x + a.width <= b.x || b.x + b.width <= a.x);
  const overlapY = !(a.y + a.height <= b.y || b.y + b.height <= a.y);
  return overlapX && overlapY;
}

async function runTest() {
  const { server, url } = await ensureServer();
  console.log(`🚀 Starting Playwright E2E verification on ${url} ...`);

  const errors = [];
  const warnings = [];
  const browser = await chromium.launch({ headless: true });

  const attachErrorListeners = (page) => {
    page.on('pageerror', (err) => {
      console.error('❌ [Page Error]:', err.message);
      errors.push(err.message);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error('❌ [Console Error]:', msg.text());
        errors.push(msg.text());
      } else if (msg.type() === 'warning') {
        warnings.push(msg.text());
      }
    });
  };

  try {
    // =====================================================
    // PART A: DESKTOP E2E (1440x900)
    // =====================================================
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    attachErrorListeners(page);

    // 1. Load page & verify map container + tiles + clusters/markers
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('.leaflet-container', { timeout: 5000 });
    await page.waitForSelector('.leaflet-tile', { timeout: 10000 });

    const singleMarkers = await page.$$('.meme-marker');
    const clusterBadges = await page.$$('.meme-cluster-badge');
    const sidebarCards = await page.locator('article[data-testid="meme-card"]').count();
    console.log(
      `✅ Desktop loaded: ${singleMarkers.length} markers + ${clusterBadges.length} clusters; ${sidebarCards} cards`
    );
    if (singleMarkers.length + clusterBadges.length === 0 || sidebarCards !== 46) {
      throw new Error(`Expected 46 sidebar cards and visible markers/clusters (got cards=${sidebarCards})`);
    }

    // 1b. Verify all 6 category filter buttons fit inside sidebar without horizontal clipping
    const sidebarBox = await page.locator('aside').boundingBox();
    const catButtons = page.locator('[data-testid="category-tabs"] button');
    const catCount = await catButtons.count();
    if (catCount !== 6 || !sidebarBox) {
      throw new Error(`Expected 6 category buttons inside sidebar, got ${catCount}`);
    }
    for (let i = 0; i < catCount; i++) {
      const btn = catButtons.nth(i);
      const label = (await btn.innerText()).trim();
      const box = await btn.boundingBox();
      if (!box || box.x < sidebarBox.x || box.x + box.width > sidebarBox.x + sidebarBox.width + 1) {
        throw new Error(`Category button "${label}" clipped outside sidebar! btn=${JSON.stringify(box)}, sidebar=${JSON.stringify(sidebarBox)}`);
      }
    }
    // Click the last category ("社會時事") to verify it is directly clickable and filters cards
    await catButtons.last().click();
    await page.waitForTimeout(150);
    const societyCount = await page.locator('article[data-testid="meme-card"]').count();
    if (societyCount === 0 || societyCount >= 46) {
      throw new Error(`Clicking last category button did not filter cards cleanly (got ${societyCount})`);
    }
    await catButtons.first().click();
    await page.waitForTimeout(150);
    console.log(`✅ All ${catCount} category tabs fully visible inside sidebar (no clipping) & clickable`);

    // 2. Test malformed URL hash resilience (no URIError)
    await page.evaluate(() => {
      window.location.hash = '#meme-100%';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      window.history.replaceState(null, '', window.location.pathname);
    });
    console.log('✅ Malformed URL hash handled safely without URIError');

    // 3. Test 臺/台 normalized search
    const searchInput = page.locator('aside input[type="search"]');
    await searchInput.fill('臺北');
    await page.waitForTimeout(200);
    const taipeiCount = await page.locator('article[data-testid="meme-card"]').count();
    if (taipeiCount < 10) {
      throw new Error(`Expected >= 10 matches for "臺北", got ${taipeiCount}`);
    }
    console.log(`✅ Normalized search "臺北" matched ${taipeiCount} memes`);

    // 4. Test Random Teleport when filtered list is empty resets filter & opens popup
    await searchInput.fill('絕對不存在的關鍵字XYZ');
    await page.waitForTimeout(150);
    if ((await page.locator('article[data-testid="meme-card"]').count()) !== 0) {
      throw new Error('Expected 0 cards for nonexistent search query');
    }
    await page.locator('header button:has-text("隨機傳送門")').click();
    await page.waitForSelector('.leaflet-popup', { timeout: 5000 });
    if ((await page.locator('article[data-testid="meme-card"]').count()) !== 46) {
      throw new Error('Random Teleport from empty search did not reset filters!');
    }
    console.log('✅ Random Teleport from empty filter resets filters & opens popup');

    // 5. Test Popular Sort changes card order AND preserves open Popup
    await page.locator('aside button:has-text("進階篩選")').click();
    const firstIdBeforeSort = await page.locator('article[data-testid="meme-card"]').first().getAttribute('data-meme-id');
    await page.locator('aside button:has-text("熱門程度")').click();
    await page.waitForTimeout(200);
    const firstIdAfterSort = await page.locator('article[data-testid="meme-card"]').first().getAttribute('data-meme-id');
    if (firstIdBeforeSort === firstIdAfterSort) {
      throw new Error(`Popular sort did not change first card order (${firstIdBeforeSort})`);
    }
    if ((await page.locator('.leaflet-popup').count()) === 0) {
      throw new Error('Changing sort order unexpectedly closed the open map Popup!');
    }
    console.log(`✅ Popular sort updated list (${firstIdBeforeSort} -> ${firstIdAfterSort}) while preserving open Popup`);
    await page.locator('aside button:has-text("年份舊到新")').click();

    // 6. Test card selection, active pulse marker, popup links, close button overlap, AND re-clicking same card
    const firstCardLocateBtn = page.locator('article[data-testid="meme-card"]').first().locator('button').first();
    await firstCardLocateBtn.click();
    await page.locator('.leaflet-popup:has-text("一定是大拇指啦")').waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForTimeout(250);
    if ((await page.locator('.meme-marker.active').count()) < 1) {
      throw new Error('Expected selected marker to have .active class!');
    }

    // Close popup, then click the SAME card again -> popup must reopen!
    await page.locator('.leaflet-popup-close-button').click();
    await page.waitForTimeout(200);
    await firstCardLocateBtn.click();
    await page.waitForSelector('.leaflet-popup', { timeout: 5000 });
    console.log('✅ Re-clicking already-selected card re-opens map Popup');

    const popupPlaceLink = await page.locator('.leaflet-popup a:has-text("地標")').getAttribute('href');
    const popupDirLink = await page.locator('.leaflet-popup a:has-text("導航")').getAttribute('href');
    if (!popupPlaceLink?.includes('/maps/search/?api=1&query=') || !popupDirLink?.includes('/maps/dir/?api=1&destination=')) {
      throw new Error(`Invalid popup Google Maps links: ${popupPlaceLink} / ${popupDirLink}`);
    }

    const closeBtnBox = await page.locator('.leaflet-popup-close-button').boundingBox();
    const yearBox = await page.locator('.leaflet-popup span:has-text("年")').first().boundingBox();
    if (boxesOverlap(closeBtnBox, yearBox)) {
      throw new Error('Close button and Year element overlap!');
    }
    console.log('✅ Popup links & non-overlapping close button verified');

    // 6b. Test clicking Leaflet Popup "迷因百科" button opens Encyclopedia <dialog> (catches StrictMode stale close regressions)
    await page.locator('.leaflet-popup button[data-action="open-modal"]').first().click();
    const detailDialog = page.locator('dialog[data-testid="meme-detail-modal"][open]');
    await detailDialog.waitFor({ timeout: 5000 });
    await page.waitForTimeout(250);
    if ((await detailDialog.count()) !== 1) {
      throw new Error('Popup "迷因百科" button did not keep MemeDetailModal open!');
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    if ((await page.locator('dialog[data-testid="meme-detail-modal"][open]').count()) !== 0) {
      throw new Error('Escape did not close MemeDetailModal opened from Popup!');
    }
    console.log('✅ Popup "迷因百科" button opens & stays open in <dialog> cleanly');

    // 7. Test keyboard Enter on non-nested "百科詳情" button + native <dialog> + focus restoration
    const firstDetailBtn = page.locator('article[data-testid="meme-card"]').first().locator('button:has-text("百科詳情")');
    await firstDetailBtn.focus();
    await page.keyboard.press('Enter');
    await detailDialog.waitFor({ timeout: 5000 });
    const modalText = await detailDialog.innerText();
    if (!modalText.includes('事件概要') || !modalText.includes('前因後果與發跡脈絡')) {
      throw new Error('MemeDetailModal missing description ("事件概要") or originStory section!');
    }
    if (!page.url().includes('#meme-')) {
      throw new Error(`Expected URL hash to sync to #meme-..., got ${page.url()}`);
    }
    // Close via Close button and assert focus returns to the invoking "百科詳情" button
    await detailDialog.locator('button:has-text("關閉")').last().click();
    await page.waitForTimeout(200);
    if ((await page.locator('dialog[data-testid="meme-detail-modal"][open]').count()) !== 0) {
      throw new Error('Clicking Close button did not close MemeDetailModal!');
    }
    if (page.url().includes('#meme-')) {
      throw new Error('Closing modal did not clear #meme- hash!');
    }
    const activeTextAfterClose = await page.evaluate(() => document.activeElement?.textContent?.trim() || '');
    if (!activeTextAfterClose.includes('百科詳情')) {
      throw new Error(`Expected focus to return to "百科詳情" button, got activeElement="${activeTextAfterClose}"`);
    }
    console.log('✅ Keyboard Enter opened Encyclopedia <dialog>, description/hash/focus restoration verified');

    // 8. Test Tile Layer Toggle with real DOM assertions
    const mapWrapper = page.locator('main > div[data-map-theme]');
    const layerBtn = page.locator('header button[aria-label="切換地圖圖層"]');
    if ((await mapWrapper.getAttribute('data-map-theme')) !== 'dark') {
      throw new Error('Expected initial map theme to be dark');
    }
    await layerBtn.click();
    if ((await mapWrapper.getAttribute('data-map-theme')) !== 'light') {
      throw new Error('Expected map theme to switch to light');
    }
    await layerBtn.click();
    if ((await mapWrapper.getAttribute('data-map-theme')) !== 'satellite') {
      throw new Error('Expected map theme to switch to satellite');
    }
    await layerBtn.click();
    if ((await mapWrapper.getAttribute('data-map-theme')) !== 'dark') {
      throw new Error('Expected map theme to return to dark');
    }
    console.log('✅ Tile layer theme transitions (dark -> light -> satellite -> dark) verified');

    // 9. Test Submit <dialog> & Copy Template fallback inside top-layer dialog when navigator.clipboard rejects
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: () => Promise.reject(new Error('Blocked for fallback test')),
        },
      });
    });
    await page.locator('header button[aria-label="提供地標"]').click();
    const submitDialog = page.locator('dialog[data-testid="submit-modal"][open]');
    await submitDialog.waitFor({ timeout: 5000 });
    await submitDialog.locator('button:has-text("複製範本")').click();
    await submitDialog.locator('text=已複製範本！').waitFor({ timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    if ((await page.locator('dialog[data-testid="submit-modal"][open]').count()) !== 0) {
      throw new Error('Esc did not close Submit modal!');
    }
    console.log('✅ Submit <dialog> legacy fallback copy inside top-layer & Esc dismissal verified');

    // 10. Test About <dialog>
    await page.locator('header button[aria-label="關於本站與朝聖守則"]').click();
    const aboutDialog = page.locator('dialog[data-testid="about-modal"][open]');
    await aboutDialog.waitFor({ timeout: 5000 });
    const aboutText = await aboutDialog.innerText();
    if (!aboutText.includes('Antigravity & Gemini 4 Neon High') || !aboutText.includes('下架') || !aboutText.includes('v1.3.0')) {
      throw new Error('About modal missing expected attribution, takedown policy, or version!');
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    console.log('✅ About <dialog> verified (Antigravity & Gemini 4 Neon High, v1.3.0, takedown policy)');

    // 11. Test GPS Nearest Meme Radar & verify toast clears sidebar search input and clear preserves non-nearest sort
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 25.0477, longitude: 121.517 });
    await page.locator('header button[aria-label="離我最近"]').click();
    await page.waitForSelector('[data-testid="location-notice"]', { timeout: 5000 });
    await page.waitForSelector('.user-location-custom-icon', { timeout: 5000 });
    await page.waitForSelector('text=GPS 雷達已鎖定', { timeout: 5000 });

    const desktopToastBox = await page.locator('[data-testid="location-notice"]').boundingBox();
    const searchBoxBounds = await searchInput.boundingBox();
    const headerBoxBounds = await page.locator('header').boundingBox();
    if (boxesOverlap(desktopToastBox, searchBoxBounds) || boxesOverlap(desktopToastBox, headerBoxBounds)) {
      throw new Error(`Desktop GPS toast overlaps header or sidebar search box! toast=${JSON.stringify(desktopToastBox)}, header=${JSON.stringify(headerBoxBounds)}, search=${JSON.stringify(searchBoxBounds)}`);
    }

    // Switch to popular sort, then clear GPS -> popular sort should be preserved
    await page.locator('aside button:has-text("熱門程度")').click();
    await page.locator('aside button:has-text("解除定位")').click();
    await page.waitForTimeout(150);
    const popularStillActive = await page.locator('aside button:has-text("熱門程度")').getAttribute('aria-pressed');
    if (popularStillActive !== 'true') {
      throw new Error(`Clearing GPS location unexpectedly reset non-nearest sort! aria-pressed=${popularStillActive}`);
    }
    console.log('✅ Desktop GPS Radar, map-centered toast, and sort preservation verified');

    await page.screenshot({ path: path.resolve('./verification_screenshot.png'), fullPage: true });
    await context.close();

    // =====================================================
    // PART B: MOBILE VIEWPORT E2E (375x812)
    // =====================================================
    console.log('👉 Running Mobile Viewport (375x812) E2E checks...');
    const mobileCtx = await browser.newContext({
      viewport: { width: 375, height: 812 },
      permissions: ['geolocation'],
      geolocation: { latitude: 25.0477, longitude: 121.517 },
    });
    const mobilePage = await mobileCtx.newPage();
    attachErrorListeners(mobilePage);

    await mobilePage.goto(url, { waitUntil: 'networkidle' });
    await mobilePage.waitForSelector('.leaflet-container', { timeout: 5000 });

    // Verify floating "迷因清單" button does NOT overlap Leaflet zoom controls
    const toggleBtn = mobilePage.locator('button[data-testid="mobile-sidebar-toggle"]');
    const zoomCtrl = mobilePage.locator('.leaflet-control-zoom');
    const toggleBox = await toggleBtn.boundingBox();
    const zoomBox = await zoomCtrl.boundingBox();
    if (boxesOverlap(toggleBox, zoomBox)) {
      throw new Error('Mobile floating sidebar button overlaps Leaflet zoom controls!');
    }
    console.log('✅ Mobile floating button cleanly separated from Leaflet zoom controls');

    // Open mobile drawer, verify explicit close button works (no deadlock)
    await toggleBtn.click();
    await mobilePage.waitForTimeout(350);
    const closeDrawerBtn = mobilePage.locator('button[data-testid="mobile-sidebar-close"]');
    await closeDrawerBtn.waitFor({ state: 'visible', timeout: 3000 });
    await closeDrawerBtn.click();
    await mobilePage.waitForTimeout(350);
    await toggleBtn.waitFor({ state: 'visible', timeout: 3000 });
    console.log('✅ Mobile drawer opens and closes cleanly via explicit close button');

    // Reopen drawer and close via Escape key
    await toggleBtn.click();
    await mobilePage.waitForTimeout(350);
    await mobilePage.keyboard.press('Escape');
    await mobilePage.waitForTimeout(350);
    await toggleBtn.waitFor({ state: 'visible', timeout: 3000 });
    console.log('✅ Mobile drawer closes cleanly via Escape key');

    // Trigger GPS Toast on 375px mobile and verify horizontal bounds are NOT clipped off-screen
    await mobilePage.locator('header button[aria-label="離我最近"]').click();
    const mobileToast = mobilePage.locator('[data-testid="location-notice"]');
    await mobileToast.waitFor({ state: 'visible', timeout: 5000 });
    await mobilePage.waitForTimeout(300);
    const toastBox = await mobileToast.boundingBox();
    if (!toastBox || toastBox.x < 0 || toastBox.x + toastBox.width > 376) {
      throw new Error(`Mobile GPS toast clipped out of 375px viewport! box=${JSON.stringify(toastBox)}`);
    }
    console.log(`✅ Mobile GPS Toast centered within 375px viewport (x=${Math.round(toastBox.x)}, w=${Math.round(toastBox.width)})`);

    // Verify 320px narrow mobile header, popup containment, and drawer card list visibility
    await mobilePage.setViewportSize({ width: 320, height: 568 });
    await mobilePage.waitForTimeout(150);
    const aboutBtnBox320 = await mobilePage.locator('header button[aria-label="關於本站與朝聖守則"]').boundingBox();
    if (!aboutBtnBox320 || aboutBtnBox320.x + aboutBtnBox320.width > 321) {
      throw new Error(`320px narrow mobile header clipped About button! box=${JSON.stringify(aboutBtnBox320)}`);
    }

    // Trigger Random Teleport on 320px and verify popup fits inside viewport without right clipping
    await mobilePage.locator('header button[aria-label="隨機傳送門"]').click();
    const narrowPopup = mobilePage.locator('.leaflet-popup-content-wrapper');
    await narrowPopup.waitFor({ state: 'visible', timeout: 5000 });
    await mobilePage.waitForTimeout(350);
    const narrowPopupBox = await narrowPopup.boundingBox();
    if (!narrowPopupBox || narrowPopupBox.x < 0 || narrowPopupBox.x + narrowPopupBox.width > 321) {
      throw new Error(`320px Leaflet popup clipped horizontally! box=${JSON.stringify(narrowPopupBox)}`);
    }

    // Open mobile drawer on 320px with GPS + Advanced Filters active -> card list remains readable & footer has gap
    await mobilePage.locator('button[data-testid="mobile-sidebar-toggle"]').click();
    await mobilePage.waitForTimeout(350);
    await mobilePage.locator('aside button:has-text("進階篩選")').click();
    await mobilePage.waitForTimeout(200);
    const cardListHeight = await mobilePage.evaluate(() => {
      const card = document.querySelector('article[data-testid="meme-card"]');
      return card?.parentElement?.getBoundingClientRect().height ?? 0;
    });
    if (cardListHeight < 120) {
      throw new Error(`320px drawer card list shrunk too small (${Math.round(cardListHeight)}px < 120px)`);
    }
    const locBox = await mobilePage.locator('article[data-testid="meme-card"] [data-testid="card-location"]').first().boundingBox();
    const detailBtnBox = await mobilePage.locator('article[data-testid="meme-card"] button:has-text("百科詳情")').first().boundingBox();
    if (!locBox || !detailBtnBox || detailBtnBox.x - (locBox.x + locBox.width) < 6) {
      throw new Error(`Card footer location collides with 百科詳情 button! loc=${JSON.stringify(locBox)}, btn=${JSON.stringify(detailBtnBox)}`);
    }
    console.log(`✅ Narrow mobile (320px) header, popup containment, drawer scroll area (${Math.round(cardListHeight)}px), and footer gap verified`);

    await mobileCtx.close();
  } catch (err) {
    console.error('❌ Test failed with exception:', err);
    errors.push(err.message);
  } finally {
    await browser.close();
    if (server) server.kill('SIGTERM');
  }

  console.log('\n--- Test Summary ---');
  console.log(`Total Errors: ${errors.length}`);
  console.log(`Total Warnings: ${warnings.length}`);

  if (errors.length > 0) {
    console.error('Errors encountered:', errors);
    process.exit(1);
  } else {
    console.log('🎉 ALL DESKTOP & MOBILE PLAYWRIGHT TESTS PASSED! ZERO ERRORS!');
    process.exit(0);
  }
}

runTest();
