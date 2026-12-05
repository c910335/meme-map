import fs from 'fs';

const VALID_CATEGORIES = new Set(['streamer', 'media', 'politics', 'urban', 'society']);
const VALID_CITIES = new Set([
  '台北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣', '宜蘭縣',
  '台中市', '苗栗縣', '彰化縣', '南投縣', '雲林縣',
  '高雄市', '台南市', '屏東縣', '嘉義市', '嘉義縣',
  '花蓮縣', '台東縣',
  '澎湖縣', '金門縣', '連江縣',
]);

const BANNED_STRINGS = [
  '影片代碼',
  '緣之空',
  '聖靈的剪刀',
  '全家大溪台七店',
  '法院裁判執照',
  '政治人物一諾千金的典範',
  '莫忘初衷 1994-2023',
  '愁情煩事別尋思',
  '錄影鏡料',
];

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

function main() {
  const memes = loadMemes();
  const errors = [];
  const ids = new Set();

  if (!Array.isArray(memes) || memes.length === 0) {
    errors.push('MEMES_DATA must be a non-empty array');
  }

  for (const [idx, m] of memes.entries()) {
    const tag = `[#${idx + 1} ${m.id || 'UNKNOWN'}]`;

    if (!m.id || typeof m.id !== 'string') {
      errors.push(`${tag} Missing or invalid id`);
    } else if (ids.has(m.id)) {
      errors.push(`${tag} Duplicate id: ${m.id}`);
    } else {
      ids.add(m.id);
    }

    const requiredStrings = [
      'title',
      'subtitle',
      'locationName',
      'city',
      'district',
      'address',
      'description',
      'originStory',
      'culturalImpact',
      'pilgrimageTips',
      'gmapQuery',
      'sourceUrl',
      'sourceLabel',
    ];
    for (const field of requiredStrings) {
      if (!m[field] || typeof m[field] !== 'string' || !m[field].trim()) {
        errors.push(`${tag} Missing or empty field "${field}"`);
      }
    }

    if (!VALID_CATEGORIES.has(m.category)) {
      errors.push(`${tag} Invalid category: ${m.category}`);
    }
    if (!VALID_CITIES.has(m.city)) {
      errors.push(`${tag} Invalid or unrecognized city: ${m.city}`);
    }
    if (typeof m.year !== 'number' || m.year < 1990 || m.year > 2026) {
      errors.push(`${tag} Invalid year: ${m.year}`);
    }

    if (
      !Array.isArray(m.coordinates) ||
      m.coordinates.length !== 2 ||
      typeof m.coordinates[0] !== 'number' ||
      typeof m.coordinates[1] !== 'number'
    ) {
      errors.push(`${tag} Invalid coordinates format`);
    } else {
      const [lat, lng] = m.coordinates;
      if (lat < 21.5 || lat > 26.5 || lng < 118.0 || lng > 122.5) {
        errors.push(`${tag} Coordinates out of Taiwan bounds: [${lat}, ${lng}]`);
      }
    }

    if (!Array.isArray(m.quotes) || m.quotes.length === 0) {
      errors.push(`${tag} quotes must be a non-empty array`);
    } else {
      for (const q of m.quotes) {
        if (q.startsWith('（') && !q.startsWith('（動作：')) {
          errors.push(`${tag} Stage direction in quotes must use "（動作：...）": ${q}`);
        }
      }
    }

    if (!Array.isArray(m.tags) || m.tags.length === 0) {
      errors.push(`${tag} tags must be a non-empty array`);
    }

    if (m.sourceUrl && !m.sourceUrl.startsWith('https://')) {
      errors.push(`${tag} sourceUrl must use https://: ${m.sourceUrl}`);
    }

    if (
      m.popularityScore !== undefined &&
      (typeof m.popularityScore !== 'number' || m.popularityScore < 1 || m.popularityScore > 100)
    ) {
      errors.push(`${tag} popularityScore must be 1-100: ${m.popularityScore}`);
    }

    const fullText = JSON.stringify(m);
    for (const banned of BANNED_STRINGS) {
      if (fullText.includes(banned)) {
        errors.push(`${tag} Contains banned/hallucinated string: "${banned}"`);
      }
    }
  }

  console.log(`Validated ${memes.length} memes in src/data/memes.ts`);
  if (errors.length > 0) {
    console.error(`\n❌ Found ${errors.length} data validation error(s):`);
    for (const err of errors) console.error('  -', err);
    process.exit(1);
  }
  console.log('✅ All meme data schema, coordinate, quote syntax, and regression checks passed!');
}

main();
