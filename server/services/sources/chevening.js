import {
  cleanHtmlToText,
  computeSourceContentHash,
  decodeHtmlEntities,
} from '../../utils/html.js';
import { createPoliteFetcher } from '../../utils/robots.js';
import { EXTRACTOR_VERSION } from '../extractor.js';

export const CHEVENING_EXTERNAL_ID = 'chevening-scholarships';
export const CHEVENING_PROVIDER = 'Chevening (UK Government, FCDO)';
export const CHEVENING_APPLICATION_URL = 'https://www.chevening.org/apply/';
export const CHEVENING_ELIGIBILITY_URL =
  'https://www.chevening.org/resource-hub/guidance/eligibility/';
export const CHEVENING_WORK_EXPERIENCE_URL =
  'https://www.chevening.org/scholarships/who-can-apply/work-experience/';
export const CHEVENING_FUNDING_URL =
  'https://www.chevening.org/faqs/what-does-a-chevening-scholarship-cover/';
export const CHEVENING_TIMELINE_URL =
  'https://www.chevening.org/scholarships/application-timeline/';
export const CHEVENING_SITEMAP_URL =
  'https://www.chevening.org/wp-sitemap-posts-scholarships-1.xml';

export const CHEVENING_MAIN_PAGE_URLS = [
  CHEVENING_ELIGIBILITY_URL,
  CHEVENING_WORK_EXPERIENCE_URL,
  CHEVENING_FUNDING_URL,
  CHEVENING_TIMELINE_URL,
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

export const MUST_HEADING_TEXT = 'to be eligible for a chevening scholarship you must';
export const NOT_ELIGIBLE_HEADING_TEXT =
  'you are not eligible for a chevening scholarship if you';

function cleanInlineHtml(htmlFragment) {
  const withoutScripts = String(htmlFragment || '')
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const textOnly = withoutScripts.replace(/<[^>]+>/g, '');
  return decodeHtmlEntities(textOnly)
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBalancedBlock(html, openStart, tagName) {
  const tagTokenRe = new RegExp(`<(/?)(${tagName})\\b[^>]*>`, 'gi');
  tagTokenRe.lastIndex = openStart;
  let depth = 0;
  let innerStart = -1;

  for (const match of html.matchAll(tagTokenRe)) {
    const isClose = match[1] === '/';
    if (!isClose) {
      if (depth === 0) {
        innerStart = match.index + match[0].length;
      }
      depth += 1;
    } else {
      depth -= 1;
      if (depth === 0) {
        return {
          start: openStart,
          end: match.index + match[0].length,
          innerHtml: html.slice(innerStart, match.index),
        };
      }
    }
  }
  return null;
}

function extractListItemsRecursive(listInnerHtml) {
  const items = [];
  let cursor = 0;

  while (cursor < listInnerHtml.length) {
    const rest = listInnerHtml.slice(cursor);
    const liRelIdx = rest.search(/<li\b[^>]*>/i);
    if (liRelIdx === -1) break;

    const liStart = cursor + liRelIdx;
    const liBlock = findBalancedBlock(listInnerHtml, liStart, 'li');
    if (!liBlock) break;

    // Separate nested <ul>/<ol> blocks from this <li>'s own text
    const nestedLists = [];
    let ownHtml = '';
    let innerCursor = 0;

    while (innerCursor < liBlock.innerHtml.length) {
      const innerRest = liBlock.innerHtml.slice(innerCursor);
      const subMatch = innerRest.match(/<(ul|ol)\b[^>]*>/i);
      if (!subMatch) {
        ownHtml += innerRest;
        break;
      }
      const subStart = innerCursor + subMatch.index;
      ownHtml += liBlock.innerHtml.slice(innerCursor, subStart);
      const subBlock = findBalancedBlock(liBlock.innerHtml, subStart, subMatch[1]);
      if (!subBlock) {
        ownHtml += liBlock.innerHtml.slice(subStart);
        break;
      }
      nestedLists.push(subBlock.innerHtml);
      innerCursor = subBlock.end;
    }

    const ownText = cleanInlineHtml(ownHtml);
    if (ownText) {
      items.push(ownText);
    }

    for (const nestedInner of nestedLists) {
      items.push(...extractListItemsRecursive(nestedInner));
    }

    cursor = liBlock.end;
  }

  return items;
}

function findHeadingAndListItems(html, headingSubstring) {
  const headingRe = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  let matchedHeadingEnd = -1;
  let nextHeadingStart = html.length;

  const headings = [...String(html || '').matchAll(headingRe)];
  for (let i = 0; i < headings.length; i += 1) {
    const cleaned = cleanInlineHtml(headings[i][2]).toLowerCase();
    if (cleaned.includes(headingSubstring.toLowerCase())) {
      matchedHeadingEnd = headings[i].index + headings[i][0].length;
      if (i + 1 < headings.length) {
        nextHeadingStart = headings[i + 1].index;
      }
      break;
    }
  }

  if (matchedHeadingEnd === -1) {
    throw new Error(`Missing required heading: "${headingSubstring}"`);
  }

  const sectionHtml = html.slice(matchedHeadingEnd, nextHeadingStart);
  const listMatch = sectionHtml.match(/<(ul|ol)\b[^>]*>/i);
  if (!listMatch) {
    throw new Error(`Missing <ul>/<ol> list under heading: "${headingSubstring}"`);
  }

  const listBlock = findBalancedBlock(sectionHtml, listMatch.index, listMatch[1]);
  if (!listBlock) {
    throw new Error(`Unclosed list under heading: "${headingSubstring}"`);
  }

  const items = extractListItemsRecursive(listBlock.innerHtml);
  if (items.length === 0) {
    throw new Error(`Empty list under heading: "${headingSubstring}"`);
  }

  return items;
}

function extractFootnotes(html) {
  const footnotes = new Map();
  const blockRe = /<(p|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;

  for (const match of String(html || '').matchAll(blockRe)) {
    const text = cleanInlineHtml(match[2]);
    const fnMatch = text.match(/^(\*+)\s*\S/);
    if (fnMatch) {
      const marker = fnMatch[1];
      if (!footnotes.has(marker)) {
        footnotes.set(marker, text);
      }
    }
  }

  return footnotes;
}

function appendMatchingFootnotes(itemText, footnotes) {
  const markers = [...new Set(itemText.match(/\*+/g) || [])];
  const extras = [];
  for (const marker of markers) {
    if (footnotes.has(marker)) {
      extras.push(footnotes.get(marker));
    }
  }
  return extras.length > 0 ? `${itemText} ${extras.join(' ')}` : itemText;
}

/**
 * Deterministically parse Chevening's two eligibility lists and footnotes from raw HTML.
 * Throws if either heading or either list is missing or empty.
 */
export function parseCheveningEligibilityRequirements(eligibilityHtml) {
  const mustItems = findHeadingAndListItems(eligibilityHtml, MUST_HEADING_TEXT);
  const notEligibleItems = findHeadingAndListItems(
    eligibilityHtml,
    NOT_ELIGIBLE_HEADING_TEXT
  );
  const footnotes = extractFootnotes(eligibilityHtml);

  const formattedMust = mustItems.map(
    (item) => `Must: ${appendMatchingFootnotes(item, footnotes)}`
  );
  const formattedNotEligible = notEligibleItems.map(
    (item) => `Not eligible if you: ${appendMatchingFootnotes(item, footnotes)}`
  );

  return {
    items: [...formattedMust, ...formattedNotEligible],
    mustCount: formattedMust.length,
    notEligibleCount: formattedNotEligible.length,
  };
}

/**
 * Fetch the 3 official Chevening main pages + timeline + sitemap sequentially and respectfully.
 * Parses otherRequirements deterministically in code from the eligibility page HTML.
 */
export async function fetchCheveningSource(options = {}) {
  const {
    pageUrls = CHEVENING_MAIN_PAGE_URLS,
    sitemapUrl = CHEVENING_SITEMAP_URL,
    extractorVersion = EXTRACTOR_VERSION,
    fetcher = createPoliteFetcher(options),
  } = options;

  const pages = [];
  let eligibilityHtml = '';
  for (const url of pageUrls) {
    const html = await fetcher.fetchText(url);
    if (url === CHEVENING_ELIGIBILITY_URL) {
      eligibilityHtml = html;
    }
    const text = cleanHtmlToText(html);
    pages.push({ url, text, length: text.length });
  }

  const parsedRequirements = parseCheveningEligibilityRequirements(eligibilityHtml);

  const sitemapXml = await fetcher.fetchText(sitemapUrl);
  const eligibleNationalities = buildCheveningEligibleNationalities(sitemapXml);

  const combinedText = pages.map((p) => p.text).join('\n\n');
  const contentHash = computeSourceContentHash(
    [...pages.map((p) => p.text), eligibleNationalities.join('|')],
    extractorVersion
  );

  return {
    externalId: CHEVENING_EXTERNAL_ID,
    sourceUrl: CHEVENING_ELIGIBILITY_URL,
    provider: CHEVENING_PROVIDER,
    applicationUrl: CHEVENING_APPLICATION_URL,
    pages,
    combinedText,
    combinedLength: combinedText.length,
    eligibleNationalities,
    otherRequirements: parsedRequirements.items,
    otherRequirementsCounts: {
      must: parsedRequirements.mustCount,
      notEligible: parsedRequirements.notEligibleCount,
    },
    contentHash,
  };
}
