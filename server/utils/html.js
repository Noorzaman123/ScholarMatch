import { createHash } from 'node:crypto';

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  ndash: '-',
  mdash: '-',
  hellip: '...',
  laquo: '<<',
  raquo: '>>',
};

export function decodeHtmlEntities(text) {
  return String(text || '').replace(
    /&(#x?[0-9a-f]+|[a-z]+);/gi,
    (full, entity) => {
      const lower = entity.toLowerCase();
      if (lower.startsWith('#x')) {
        const code = Number.parseInt(lower.slice(2), 16);
        return Number.isNaN(code) ? full : String.fromCodePoint(code);
      }
      if (lower.startsWith('#')) {
        const code = Number.parseInt(lower.slice(1), 10);
        return Number.isNaN(code) ? full : String.fromCodePoint(code);
      }
      return NAMED_ENTITIES[lower] ?? full;
    }
  );
}

/**
 * Remove balanced non-content blocks matching a tag name and optional attribute filter.
 */
function stripBoilerplateContainers(html) {
  return String(html || '')
    // Remove HTML comments
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // Always remove non-content tags
    .replace(/<(script|style|noscript|svg|template|iframe|form|nav|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    // Remove site-level <header> unless it is a section heading wrapper (e.g., class="section-header...")
    .replace(/<header\b(?![^>]*class=["'][^"']*section-header)[^>]*>[\s\S]*?<\/header>/gi, ' ')
    // Remove screen-reader-only / cookie-banner / consent / modal / newsletter elements
    .replace(
      /<(div|section|aside|span|p)\b[^>]*(?:id|class)=["'][^"']*(?:cookie|consent|cmplz|onetrust|gdpr|screen-reader-text|sr-only|visually-hidden|social-share|newsletter)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      ' '
    );
}

/**
 * Extract readable main-content plain text from HTML.
 * Preserves headings and inserts newlines/whitespace only around block elements
 * (never around inline tags such as span, a, strong, em, b, i, sup, sub, abbr).
 */
export function cleanHtmlToText(html) {
  const raw = String(html || '');
  const mainMatch = raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const bodyMatch = raw.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const scope = mainMatch ? mainMatch[1] : bodyMatch ? bodyMatch[1] : raw;

  const stripped = stripBoilerplateContainers(scope);

  // Insert newlines only around block elements; strip inline tags with '' (no space)
  const withBreaks = stripped
    .replace(/<\/?(?:h[1-6]|p|div|li|section|article|tr|blockquote|header)\b[^>]*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:td|th)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '');

  const decoded = decodeHtmlEntities(withBreaks).replace(/\u00a0/g, ' ');

  return decoded
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/**
 * Compute deterministic SHA-256 hex hash of cleaned page text.
 */
export function hashText(text) {
  return createHash('sha256')
    .update(String(text || ''), 'utf8')
    .digest('hex');
}

/**
 * Compute a source contentHash from ordered text parts and an extractorVersion.
 */
export function computeSourceContentHash(parts, extractorVersion) {
  const payload = [String(extractorVersion ?? ''), ...parts.map((p) => String(p ?? ''))].join('\n');
  return hashText(payload);
}
