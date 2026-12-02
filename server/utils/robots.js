export const DEFAULT_USER_AGENT =
  'ScholarMatchBot/1.0 (+https://github.com/Noorzaman123/ScholarMatch; university-project)';

export const DEFAULT_MIN_DELAY_MS = 3000;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parse a robots.txt file into Allow, Disallow, and Crawl-delay rules
 * for our bot user-agent (falling back to '*').
 */
export function parseRobotsTxt(rawText, userAgent = DEFAULT_USER_AGENT) {
  const botToken = String(userAgent || '').split('/')[0].toLowerCase();
  const lines = String(rawText || '').split(/\r?\n/);

  const groups = [];
  let current = null;
  let lastWasUserAgent = false;

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const field = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (field === 'user-agent') {
      if (!current || !lastWasUserAgent) {
        current = { agents: [], allow: [], disallow: [], crawlDelayMs: 0 };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasUserAgent = true;
      continue;
    }

    lastWasUserAgent = false;
    if (!current) continue;

    if (field === 'disallow') {
      if (value) current.disallow.push(value);
    } else if (field === 'allow') {
      if (value) current.allow.push(value);
    } else if (field === 'crawl-delay') {
      const sec = Number(value);
      if (!Number.isNaN(sec) && sec > 0) {
        current.crawlDelayMs = Math.round(sec * 1000);
      }
    }
  }

  const specific = groups.filter((g) =>
    g.agents.some((a) => a !== '*' && botToken && botToken.includes(a))
  );
  const wildcard = groups.filter((g) => g.agents.includes('*'));
  const activeGroups = specific.length > 0 ? specific : wildcard;

  const allow = activeGroups.flatMap((g) => g.allow);
  const disallow = activeGroups.flatMap((g) => g.disallow);
  const crawlDelayMs = activeGroups.reduce(
    (max, g) => Math.max(max, g.crawlDelayMs),
    0
  );

  return { allow, disallow, crawlDelayMs };
}

function matchesRule(pathWithQuery, rule) {
  if (!rule) return false;
  if (rule.includes('*')) {
    const escaped = rule
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    const anchorEnd = escaped.endsWith('$') ? '' : '';
    return new RegExp(`^${escaped}${anchorEnd}`).test(pathWithQuery);
  }
  return pathWithQuery.startsWith(rule);
}

/**
 * Evaluate whether a URL path+query is allowed by parsed robots.txt rules.
 * Longest matching path rule wins; Allow wins ties.
 */
export function isPathAllowed(pathWithQuery, rules) {
  if (!rules) return true;

  let bestAllowLen = -1;
  for (const rule of rules.allow || []) {
    if (matchesRule(pathWithQuery, rule)) {
      bestAllowLen = Math.max(bestAllowLen, rule.length);
    }
  }

  let bestDisallowLen = -1;
  for (const rule of rules.disallow || []) {
    if (matchesRule(pathWithQuery, rule)) {
      bestDisallowLen = Math.max(bestDisallowLen, rule.length);
    }
  }

  if (bestDisallowLen === -1) return true;
  return bestAllowLen >= bestDisallowLen;
}

/**
 * Create a sequential polite HTTP fetcher that:
 * - Checks robots.txt for EVERY URL before fetching
 * - Respects Crawl-delay and enforces a minimum 3s delay between requests
 * - Sends a descriptive User-Agent
 * - Stops early on repeated consecutive errors
 */
export function createPoliteFetcher({
  userAgent = DEFAULT_USER_AGENT,
  minDelayMs = DEFAULT_MIN_DELAY_MS,
  maxConsecutiveErrors = 3,
  fetchImpl = globalThis.fetch,
  sleepImpl = defaultSleep,
} = {}) {
  const robotsCache = new Map();
  let lastRequestAt = 0;
  let consecutiveErrors = 0;

  async function pace(extraDelayMs = 0) {
    const requiredDelay = Math.max(minDelayMs, extraDelayMs);
    if (lastRequestAt > 0) {
      const elapsed = Date.now() - lastRequestAt;
      const waitMs = requiredDelay - elapsed;
      if (waitMs > 0) {
        await sleepImpl(waitMs);
      }
    }
  }

  async function rawGet(url, extraDelayMs = 0) {
    if (consecutiveErrors >= maxConsecutiveErrors) {
      throw new Error(
        `Stopping fetch: ${consecutiveErrors} consecutive request failures.`
      );
    }

    await pace(extraDelayMs);
    lastRequestAt = Date.now();

    let response;
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: {
          'User-Agent': userAgent,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        redirect: 'follow',
      });
    } catch (err) {
      consecutiveErrors += 1;
      throw new Error(`Network error fetching ${url}: ${err.message}`);
    }

    if (!response.ok) {
      consecutiveErrors += 1;
      const error = new Error(`HTTP ${response.status} fetching ${url}`);
      error.status = response.status;
      throw error;
    }

    consecutiveErrors = 0;
    return await response.text();
  }

  async function getRobotsForOrigin(origin) {
    if (robotsCache.has(origin)) {
      return robotsCache.get(origin);
    }

    const robotsUrl = `${origin}/robots.txt`;
    let rules = { allow: [], disallow: [], crawlDelayMs: 0 };
    try {
      const rawRobots = await rawGet(robotsUrl, 0);
      rules = parseRobotsTxt(rawRobots, userAgent);
    } catch (err) {
      // 404 on robots.txt means no explicit restrictions; rethrow repeated fatal errors
      if (err?.status !== 404 && consecutiveErrors >= maxConsecutiveErrors) {
        throw err;
      }
    }

    robotsCache.set(origin, rules);
    return rules;
  }

  async function fetchText(targetUrl) {
    const parsed = new URL(targetUrl);
    const rules = await getRobotsForOrigin(parsed.origin);
    const pathWithQuery = `${parsed.pathname}${parsed.search}`;

    if (!isPathAllowed(pathWithQuery, rules)) {
      throw new Error(`Disallowed by robots.txt: ${targetUrl}`);
    }

    return rawGet(targetUrl, rules.crawlDelayMs);
  }

  return {
    fetchText,
    getRobotsForOrigin,
  };
}
