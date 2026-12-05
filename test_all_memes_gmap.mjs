import { chromium } from 'playwright';
import fs from 'fs';

const MAX_DISTANCE_KM = 0.5;

function loadMemes() {
  const content = fs.readFileSync('./src/data/memes.ts', 'utf8');
  const startMarker = 'export const MEMES_DATA: MemeItem[] = ';
  const endMarker = '\nexport const memes = MEMES_DATA;';
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error('Could not locate MEMES_DATA array in src/data/memes.ts');
  }
  const jsonStr = content
    .slice(startIdx + startMarker.length, endIdx)
    .trim()
    .replace(/;$/, '');
  return JSON.parse(jsonStr);
}

function haversineKm([lat1, lon1], [lat2, lon2]) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function extractGmapCoords(url) {
  // Prefer exact place pin (!3dLAT!4dLNG) over viewport center (@LAT,LNG)
  const exactMatch = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (exactMatch) {
    return [parseFloat(exactMatch[1]), parseFloat(exactMatch[2])];
  }
  const viewMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (viewMatch) {
    return [parseFloat(viewMatch[1]), parseFloat(viewMatch[2])];
  }
  return null;
}

async function checkQuery(browser, meme) {
  const context = await browser.newContext({
    locale: 'zh-TW',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  });
  const page = await context.newPage();
  const query = meme.gmapQuery;
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

  try {
    await page.goto(url, { waitUntil: 'load', timeout: 25000 });
    await page.waitForTimeout(4000);

    const finalUrl = page.url();
    const title = await page.title();
    const isPlaceUrl = finalUrl.includes('/place/');
    const feedLocator = page.locator('[role="feed"]');
    const hasFeed = (await feedLocator.count()) > 0;

    let feedItems = [];
    if (hasFeed) {
      const items = page.locator(
        '[role="feed"] > div [role="article"], [role="feed"] > div a[href*="/place/"]'
      );
      const count = await items.count();
      for (let i = 0; i < Math.min(count, 5); i++) {
        const text = await items.nth(i).innerText().catch(() => '');
        feedItems.push(text.split('\n')[0].trim());
      }
    }

    let h1Text = '';
    const h1Locator = page.locator('h1');
    if ((await h1Locator.count()) > 0) {
      h1Text = (await h1Locator.first().innerText().catch(() => '')).trim();
    }

    const gmapCoords = extractGmapCoords(finalUrl);
    const distanceKm = gmapCoords
      ? Number(haversineKm(meme.coordinates, gmapCoords).toFixed(3))
      : null;

    const isSingleCard =
      isPlaceUrl && Boolean(h1Text) && h1Text !== '結果' && h1Text !== 'Results' && !hasFeed;
    const isWithinDistance = distanceKm !== null && distanceKm <= MAX_DISTANCE_KM;
    const passed = isSingleCard && isWithinDistance;

    return {
      id: meme.id,
      title: meme.title,
      query,
      passed,
      isSingleCard,
      isPlaceUrl,
      isWithinDistance,
      distanceKm,
      gmapCoords,
      h1Text,
      hasFeed,
      feedCount: feedItems.length,
      feedItems,
      finalUrl,
      pageTitle: title,
    };
  } catch (err) {
    return {
      id: meme.id,
      title: meme.title,
      query,
      passed: false,
      isSingleCard: false,
      isWithinDistance: false,
      error: err.message,
    };
  } finally {
    await context.close();
  }
}

async function main() {
  const memes = loadMemes();
  console.log(`Auditing all ${memes.length} memes on Google Maps (Zero-Feed + <= ${MAX_DISTANCE_KM}km accuracy)...`);
  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (let i = 0; i < memes.length; i++) {
    const meme = memes[i];
    process.stdout.write(`[${i + 1}/${memes.length}] Checking "${meme.id}" (${meme.gmapQuery})... `);
    const res = await checkQuery(browser, meme);
    results.push(res);
    const distLabel = res.distanceKm !== null && res.distanceKm !== undefined ? `${res.distanceKm}km` : '?km';
    if (res.passed) {
      console.log(`✅ PASS ("${res.h1Text}", Δ=${distLabel})`);
    } else if (!res.isSingleCard) {
      console.log(
        `❌ MULTI/FEED (${res.feedCount} items: ${res.feedItems ? res.feedItems.join(', ') : res.error})`
      );
    } else {
      console.log(`❌ COORD DRIFT ("${res.h1Text}", Δ=${distLabel} > ${MAX_DISTANCE_KM}km)`);
    }
  }

  await browser.close();
  fs.writeFileSync('./scratch_gmap_audit_results.json', JSON.stringify(results, null, 2));
  console.log('\nAudit complete! Results saved to ./scratch_gmap_audit_results.json');

  const failed = results.filter((r) => !r.passed);
  console.log(`\n=== Summary ===`);
  console.log(`Total passed (Single Card + Accurate Coords): ${results.length - failed.length} / ${results.length}`);
  console.log(`Total failed: ${failed.length} / ${results.length}`);

  if (failed.length > 0) {
    console.error('\nFailed entries:');
    for (const f of failed) {
      console.error(
        `- [${f.id}] query="${f.query}" | H1="${f.h1Text}" | Δ=${f.distanceKm ?? '?'}km | Feed=${f.feedCount ?? f.error}`
      );
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
