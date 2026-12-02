export const SYSTEM_PROMPT_JSON =
  'Return JSON only. Use null when the text does not state a value. Never guess.';

export const DEFAULT_MAX_TEXT_CHARS = 12000;
const DEFAULT_RETRY_DELAY_MS = 1500;
const MAX_RETRY_AFTER_MS = 60000;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Read OpenAI-compatible LLM configuration purely from environment variables.
 * Never hardcodes a provider.
 */
export function getLlmConfig(env = process.env) {
  return {
    baseURL: String(env.LLM_BASE_URL || '').trim().replace(/\/+$/, ''),
    model: String(env.LLM_MODEL || '').trim(),
    apiKey: String(env.LLM_API_KEY || '').trim(),
  };
}

/**
 * Trim page text to a safe length before sending to free-tier models.
 */
export function trimPageText(text, maxChars = DEFAULT_MAX_TEXT_CHARS) {
  const normalized = String(text || '').trim();
  if (!normalized || normalized.length <= maxChars) {
    return normalized;
  }
  return normalized.slice(0, maxChars).trim();
}

function parseRetryAfterMs(headers, fallbackMs = DEFAULT_RETRY_DELAY_MS) {
  if (!headers || typeof headers.get !== 'function') {
    return fallbackMs;
  }
  const raw = headers.get('retry-after');
  if (!raw) {
    return fallbackMs;
  }

  const seconds = Number(raw);
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.min(Math.round(seconds * 1000), MAX_RETRY_AFTER_MS);
  }

  const targetDateMs = Date.parse(raw);
  if (!Number.isNaN(targetDateMs)) {
    const diffMs = Math.max(0, targetDateMs - Date.now());
    return Math.min(diffMs, MAX_RETRY_AFTER_MS);
  }

  return fallbackMs;
}

function stripJsonFences(rawContent) {
  const text = String(rawContent || '').trim();
  const fenceMatch = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : text;
}

function validateWithSchema(rawContent, schema) {
  let parsed;
  try {
    parsed =
      typeof rawContent === 'string'
        ? JSON.parse(stripJsonFences(rawContent))
        : rawContent;
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err.message}`,
    };
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ');
    return {
      ok: false,
      error: `Schema validation failed: ${details}`,
    };
  }

  return { ok: true, data: result.data };
}

/**
 * Call an OpenAI-compatible /chat/completions endpoint using fetch.
 * Handles HTTP 429 by waiting for Retry-After (if present) and retrying once.
 * Never throws: returns { content, model, usage } or { error, status }.
 */
export async function callLLM(messages, options = {}) {
  const {
    env = process.env,
    temperature = 0,
    fetchImpl = globalThis.fetch,
    sleepImpl = defaultSleep,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    responseFormat = null,
  } = options;

  const config = getLlmConfig(env);
  if (!config.baseURL || !config.model || !config.apiKey) {
    return {
      error: 'LLM configuration missing (LLM_BASE_URL, LLM_MODEL, LLM_API_KEY required).',
      status: null,
    };
  }

  if (typeof fetchImpl !== 'function') {
    return {
      error: 'No fetch implementation available for LLM call.',
      status: null,
    };
  }

  const safeTemp = Math.min(0.2, Math.max(0, Number(temperature) || 0));
  const endpoint = `${config.baseURL}/chat/completions`;
  const payload = {
    model: config.model,
    messages,
    temperature: safeTemp,
    ...(responseFormat ? { response_format: responseFormat } : {}),
  };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      return {
        error: `LLM network error: ${err.message}`,
        status: null,
      };
    }

    if (response.status === 429) {
      if (attempt === 0) {
        const waitMs = parseRetryAfterMs(response.headers, retryDelayMs);
        await sleepImpl(waitMs);
        continue;
      }
      return {
        error: 'Rate limited (HTTP 429) after retry.',
        status: 429,
      };
    }

    if (!response.ok) {
      let errorMessage = `LLM request failed with status ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson?.error?.message) {
          errorMessage = errJson.error.message;
        }
      } catch {
        // Ignore non-JSON error body
      }
      return {
        error: errorMessage,
        status: response.status,
      };
    }

    let data;
    try {
      data = await response.json();
    } catch (err) {
      return {
        error: `Failed to parse LLM HTTP response JSON: ${err.message}`,
        status: response.status,
      };
    }

    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      return {
        error: 'LLM response did not contain message content.',
        status: response.status,
      };
    }

    return {
      content,
      model: data?.model || config.model,
      usage: data?.usage || null,
    };
  }

  return {
    error: 'LLM request failed.',
    status: null,
  };
}

/**
 * Ask the LLM for JSON matching a zod schema, retrying ONCE on invalid JSON/schema.
 * Skips calling the model if contentHash matches previousHash.
 * Trims long page text before sending.
 *
 * Returns { data } (or { data: null, skipped: true } when unchanged) or { error, status? }.
 */
export async function callLlmJson({
  text = '',
  prompt = '',
  schema,
  contentHash = null,
  previousHash = null,
  maxChars = DEFAULT_MAX_TEXT_CHARS,
  temperature = 0,
  systemPrompt = SYSTEM_PROMPT_JSON,
  ...llmOptions
} = {}) {
  if (contentHash && previousHash && contentHash === previousHash) {
    return { data: null, skipped: true };
  }

  if (!schema || typeof schema.safeParse !== 'function') {
    return { error: 'A valid zod schema is required.' };
  }

  const trimmedText = trimPageText(text, maxChars);
  if (!trimmedText && !String(prompt || '').trim()) {
    return { error: 'Input text or prompt is required.' };
  }

  const userContent = [String(prompt || '').trim(), trimmedText]
    .filter(Boolean)
    .join('\n\n');

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent },
  ];

  // Attempt 1
  const firstRes = await callLLM(messages, { temperature, ...llmOptions });
  if (firstRes.error) {
    return { error: firstRes.error, status: firstRes.status ?? null };
  }

  const firstCheck = validateWithSchema(firstRes.content, schema);
  if (firstCheck.ok) {
    return { data: firstCheck.data };
  }

  // Retry ONCE on JSON/schema failure
  const retryMessages = [
    ...messages,
    { role: 'assistant', content: firstRes.content },
    {
      role: 'user',
      content: `Your previous response was invalid (${firstCheck.error}). Return JSON only matching the requested structure. Use null when the text does not state a value. Never guess.`,
    },
  ];

  const secondRes = await callLLM(retryMessages, { temperature, ...llmOptions });
  if (secondRes.error) {
    return { error: secondRes.error, status: secondRes.status ?? null };
  }

  const secondCheck = validateWithSchema(secondRes.content, schema);
  if (secondCheck.ok) {
    return { data: secondCheck.data };
  }

  return {
    error: `LLM JSON validation failed after retry: ${secondCheck.error}`,
  };
}
