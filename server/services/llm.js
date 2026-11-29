const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 500;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Read primary and optional fallback OpenAI-compatible provider config from env.
 * Never hardcodes a provider.
 */
export function getLlmConfig(env = process.env) {
  const primary = {
    baseURL: String(env.LLM_BASE_URL || '').trim(),
    apiKey: String(env.LLM_API_KEY || '').trim(),
    model: String(env.LLM_MODEL || '').trim(),
  };

  const fallback = {
    baseURL: String(env.LLM_FALLBACK_BASE_URL || '').trim(),
    apiKey: String(env.LLM_FALLBACK_API_KEY || '').trim(),
    model: String(env.LLM_FALLBACK_MODEL || '').trim(),
  };

  const hasFallback = Boolean(
    fallback.baseURL && fallback.apiKey && fallback.model
  );

  return {
    primary,
    fallback: hasFallback ? fallback : null,
  };
}

function parseRetryAfterMs(headers) {
  if (!headers || typeof headers.get !== 'function') return null;
  const raw = headers.get('retry-after');
  if (!raw) return null;
  const seconds = Number(raw);
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }
  return null;
}

function buildMockResponse(messages = []) {
  const joined = messages
    .map((m) => (typeof m?.content === 'string' ? m.content : ''))
    .join('\n')
    .toLowerCase();

  // If prompt asks for JSON criteria extraction, return a valid all-null JSON payload
  if (
    joined.includes('mingpa') &&
    joined.includes('minielts') &&
    joined.includes('degreelevels')
  ) {
    return {
      content: JSON.stringify({
        minGpa: null,
        minIelts: null,
        degreeLevels: null,
        fields: null,
        nationalities: null,
      }),
      model: 'mock',
      provider: 'mock',
      isMock: true,
      usage: null,
    };
  }

  return {
    content: 'Mock LLM response (LLM_API_KEY not configured).',
    model: 'mock',
    provider: 'mock',
    isMock: true,
    usage: null,
  };
}

async function callProviderWithRetry(
  providerConfig,
  messages,
  {
    temperature = 0.2,
    maxRetries = DEFAULT_MAX_RETRIES,
    baseDelayMs = DEFAULT_BASE_DELAY_MS,
    fetchImpl = globalThis.fetch,
    sleepImpl = defaultSleep,
    responseFormat = null,
  } = {}
) {
  if (!providerConfig?.baseURL || !providerConfig?.model || !providerConfig?.apiKey) {
    throw new Error('LLM provider configuration is incomplete (baseURL, apiKey, model required).');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('No fetch implementation available for LLM call.');
  }

  const endpoint = `${providerConfig.baseURL.replace(/\/+$/, '')}/chat/completions`;
  const payload = {
    model: providerConfig.model,
    messages,
    temperature,
    ...(responseFormat ? { response_format: responseFormat } : {}),
  };

  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${providerConfig.apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.status === 429) {
        if (attempt < maxRetries) {
          const retryAfterMs = parseRetryAfterMs(response.headers);
          const backoffMs = retryAfterMs ?? baseDelayMs * 2 ** attempt;
          await sleepImpl(backoffMs);
          continue;
        }
        throw new Error('LLM rate limited (HTTP 429) after retries.');
      }

      if (!response.ok) {
        let errorMessage = `LLM request failed with status ${response.status}`;
        try {
          const errJson = await response.json();
          if (errJson?.error?.message) errorMessage = errJson.error.message;
        } catch {
          // Ignore JSON parse failure on error body
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== 'string') {
        throw new Error('LLM response did not contain message content.');
      }

      return {
        content,
        model: data?.model || providerConfig.model,
        provider: providerConfig.baseURL,
        isMock: false,
        usage: data?.usage || null,
      };
    } catch (err) {
      lastError = err;
      // Only retry 429s in this loop; other errors bubble up (or trigger fallback)
      if (!String(err?.message || '').includes('429')) {
        break;
      }
    }
  }

  throw lastError || new Error('LLM request failed.');
}

/**
 * Call an OpenAI-compatible chat completions endpoint.
 * Falls back to MOCK mode when LLM_API_KEY is missing.
 * Retries HTTP 429 with exponential backoff and optionally tries a fallback provider.
 *
 * @param {Array<{role: string, content: string}>} messages
 * @param {object} [options]
 */
export async function callLLM(messages, options = {}) {
  const {
    env = process.env,
    temperature = 0.2,
    maxRetries = DEFAULT_MAX_RETRIES,
    baseDelayMs = DEFAULT_BASE_DELAY_MS,
    fetchImpl = globalThis.fetch,
    sleepImpl = defaultSleep,
    responseFormat = null,
    mockResponseBuilder = buildMockResponse,
  } = options;

  const { primary, fallback } = getLlmConfig(env);

  // Mock mode when primary API key is missing
  if (!primary.apiKey) {
    return mockResponseBuilder(messages);
  }

  const callOpts = {
    temperature,
    maxRetries,
    baseDelayMs,
    fetchImpl,
    sleepImpl,
    responseFormat,
  };

  try {
    return await callProviderWithRetry(primary, messages, callOpts);
  } catch (primaryError) {
    if (!fallback) {
      throw primaryError;
    }

    try {
      const fallbackResult = await callProviderWithRetry(
        fallback,
        messages,
        callOpts
      );
      return {
        ...fallbackResult,
        usedFallback: true,
      };
    } catch (fallbackError) {
      throw new Error(
        `Primary LLM failed (${primaryError.message}); fallback failed (${fallbackError.message})`
      );
    }
  }
}
