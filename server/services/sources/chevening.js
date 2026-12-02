import { cleanHtmlToText, hashText } from '../../utils/html.js';
import { createPoliteFetcher } from '../../utils/robots.js';

export const CHEVENING_EXTERNAL_ID = 'chevening-scholarships';
export const CHEVENING_ELIGIBILITY_URL =
  'https://www.chevening.org/resource-hub/guidance/eligibility/';
export const CHEVENING_WORK_EXPERIENCE_URL =
  'https://www.chevening.org/scholarships/who-can-apply/work-experience/';
export const CHEVENING_FUNDING_URL =
  'https://www.chevening.org/faqs/what-does-a-chevening-scholarship-cover/';
export const CHEVENING_SITEMAP_URL =
  'https://www.chevening.org/wp-sitemap-posts-scholarships-1.xml';

export const CHEVENING_MAIN_PAGE_URLS = [
  CHEVENING_ELIGIBILITY_URL,
  CHEVENING_WORK_EXPERIENCE_URL,
  CHEVENING_FUNDING_URL,
];

const NON_COUNTRY_SLUGS = new Set(['south-caucasus']);
const SMALL_WORDS = new Set(['and', 'of', 'the', 'da']);

export const SLUG_COUNTRY_OVERRIDES = {
  'cote-divoire': "Côte d'Ivoire",
  'cayman-islands-chevening-scholarship': 'Cayman Islands',
  'greece-2': 'Greece',
  denmark: 'Denmark',
  'the-netherlands': 'Netherlands',
  turkey: 'Turkey',
  'timor-leste': 'Timor-Leste',
  'guinea-bissau': 'Guinea-Bissau',
  'sao-tome-and-principe': 'São Tomé and Príncipe',
  'saint-helena-ascension-and-tristan-da-cunha':
    'Saint Helena, Ascension and Tristan da Cunha',
  'cape-verde': 'Cabo Verde',
  'republic-of-congo': 'Republic of the Congo',
};

/**
 * Parse <loc> URLs from a WordPress XML sitemap.
 */
export function parseSitemapUrls(xmlText) {
  const urls = [];
  for (const match of String(xmlText || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    urls.push(match[1].trim());
  }
  return [...new Set(urls)];
}

/**
 * Extract slug from a Chevening country URL (e.g. .../scholarship/pakistan/ -> "pakistan").
 */
export function extractSlugFromUrl(url) {
  const pathname = new URL(url).pathname.replace(/\/+$/, '');
  const parts = pathname.split('/').filter(Boolean);
  return parts[parts.length - 1] || pathname;
}

/**
 * Convert a Chevening sitemap country slug to a normalized English country name.
 */
export function slugToCountryName(slug) {
  if (SLUG_COUNTRY_OVERRIDES[slug]) {
    return SLUG_COUNTRY_OVERRIDES[slug];
  }
  return slug
    .split('-')
    .map((word, idx) =>
      idx > 0 && SMALL_WORDS.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(' ');
}

/**
 * Build a sorted, deduplicated list of eligible nationalities from sitemap URLs.
 * Excludes non-country regional buckets (e.g. "south-caucasus").
 */
export function buildCheveningEligibleNationalities(sitemapXml) {
  const names = parseSitemapUrls(sitemapXml)
    .map(extractSlugFromUrl)
    .filter((slug) => !NON_COUNTRY_SLUGS.has(slug))
    .map(slugToCountryName);

  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'en'));
}

/**
 * Fetch the 3 official Chevening main pages (eligibility, work experience, funding)
 * plus the scholarships sitemap sequentially and respectfully (robots.txt + >= 3s delay).
 *
 * Returns a single consolidated record payload ready for AI extraction and hashing.
 */
export async function fetchCheveningSource(options = {}) {
  const {
    pageUrls = CHEVENING_MAIN_PAGE_URLS,
    sitemapUrl = CHEVENING_SITEMAP_URL,
    fetcher = createPoliteFetcher(options),
  } = options;

  const pages = [];
  for (const url of pageUrls) {
    const html = await fetcher.fetchText(url);
    const text = cleanHtmlToText(html);
    pages.push({ url, text, length: text.length });
  }

  const sitemapXml = await fetcher.fetchText(sitemapUrl);
  const eligibleNationalities = buildCheveningEligibleNationalities(sitemapXml);

  const combinedText = pages.map((p) => p.text).join('\n\n');
  const hashInput = [
    ...pages.map((p) => p.text),
    eligibleNationalities.join('|'),
  ].join('\n');
  const contentHash = hashText(hashInput);

  return {
    externalId: CHEVENING_EXTERNAL_ID,
    sourceUrl: CHEVENING_ELIGIBILITY_URL,
    pages,
    combinedText,
    combinedLength: combinedText.length,
    eligibleNationalities,
    contentHash,
  };
}
