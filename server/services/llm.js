export const SYSTEM_PROMPT_JSON =
  'Return JSON only. Use null when the text does not state a value. Never guess.';

export const DEFAULT_MAX_TEXT_CHARS = 12000;
export const DEFAULT_TRUNCATION_WAIT_MS = 60000;
const DEFAULT_RETRY_DELAY_MS = 1500;
const MAX_RETRY_AFTER_MS = 120000;
const VALID_REASONING_EFFORTS = new Set(['low', 'medium', 'high']);

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Read OpenAI-compatible LLM configuration purely from environment variables.
 * Never hardcodes a provider. Optional reasoningEffort / maxTokens are null when unset.
 */
export function getLlmConfig(env = process.env) {
  const rawEffort = String(env.LLM_REASONING_EFFORT || '').trim().toLowerCase();
  const reasoningEffort = VALID_REASONING_EFFORTS.has(rawEffort) ? rawEffort : null;

  const rawMaxTokens = String(env.LLM_MAX_TOKENS || '').trim();
  const parsedMaxTokens = rawMaxTokens ? Number(rawMaxTokens) : NaN;
  const maxTokens =
    Number.isFinite(parsedMaxTokens) && parsedMaxTokens > 0
      ? Math.floor(parsedMaxTokens)
      : null;

  return {
    baseURL: String(env.LLM_BASE_URL || '').trim().replace(/\/+$/, ''),
    model: String(env.LLM_MODEL || '').trim(),
    apiKey: String(env.LLM_API_KEY || '').trim(),
    reasoningEffort,
    maxTokens,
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

function logLlmCall(logger, { model, usage, finishReason, waitMs }) {
  if (!logger || typeof logger.log !== 'function') return;
  const promptTokens = usage?.prompt_tokens ?? null;
  const completionTokens = usage?.completion_tokens ?? null;
  const reasoningTokens = usage?.completion_tokens_details?.reasoning_tokens ?? null;

  const parts = [
    `model=${model}`,
    `prompt_tokens=${promptTokens}`,
    `completion_tokens=${completionTokens}`,
  ];
  if (reasoningTokens !== null) {
    parts.push(`reasoning_tokens=${reasoningTokens}`);
  }
  parts.push(`finish_reason=${finishReason}`);
  parts.push(`wait_ms=${waitMs}`);

  logger.log(`[llm] ${parts.join(' ')}`);
}

/**
 * Call an OpenAI-compatible /chat/completions endpoint using fetch.
 * Handles HTTP 429 by waiting for Retry-After (if present) and retrying up to maxAttempts.
 * Sends reasoning_effort / max_tokens ONLY when set.
 * Never throws: returns { content, model, usage, finishReason, retryAfterMs, attempts } or { error, status, attempts }.
 */
export async function callLLM(messages, options = {}) {
  const {
    env = process.env,
    temperature = 0,
    fetchImpl = globalThis.fetch,
    sleepImpl = defaultSleep,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    maxAttempts = 2,
    preWaitMs = 0,
    logger = console,
    responseFormat = null,
  } = options;

  const config = getLlmConfig(env);
  if (!config.baseURL || !config.model || !config.apiKey) {
    return {
      error: 'LLM configuration missing (LLM_BASE_URL, LLM_MODEL, LLM_API_KEY required).',
      status: null,
      attempts: 0,
    };
  }

  if (typeof fetchImpl !== 'function') {
    return {
      error: 'No fetch implementation available for LLM call.',
      status: null,
      attempts: 0,
    };
  }

  const safeTemp = Math.min(0.2, Math.max(0, Number(temperature) || 0));
  const endpoint = `${config.baseURL}/chat/completions`;
  const payload = {
    model: config.model,
    messages,
    temperature: safeTemp,
    ...(config.maxTokens !== null ? { max_tokens: config.maxTokens } : {}),
    ...(config.reasoningEffort !== null ? { reasoning_effort: config.reasoningEffort } : {}),
    ...(responseFormat ? { response_format: responseFormat } : {}),
  };

  let totalWaitMs = preWaitMs;
  let attemptsUsed = 0;

  while (attemptsUsed < maxAttempts) {
    attemptsUsed += 1;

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
        attempts: attemptsUsed,
      };
    }

    if (response.status === 429) {
      const waitMs = parseRetryAfterMs(response.headers, retryDelayMs);
      if (attemptsUsed < maxAttempts) {
        await sleepImpl(waitMs);
        totalWaitMs += waitMs;
        continue;
      }
      return {
        error: 'Rate limited (HTTP 429) after retry.',
        status: 429,
        attempts: attemptsUsed,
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
        attempts: attemptsUsed,
      };
    }

    let data;
    try {
      data = await response.json();
    } catch (err) {
      return {
        error: `Failed to parse LLM HTTP response JSON: ${err.message}`,
        status: response.status,
        attempts: attemptsUsed,
      };
    }

    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    const finishReason = choice?.finish_reason ?? null;
    const modelUsed = data?.model || config.model;
    const usage = data?.usage || null;
    const retryAfterHeaderMs = parseRetryAfterMs(response.headers, 0);

    logLlmCall(logger, {
      model: modelUsed,
      usage,
      finishReason,
      waitMs: totalWaitMs,
    });

    if (typeof content !== 'string') {
      return {
        error: 'LLM response did not contain message content.',
        status: response.status,
        attempts: attemptsUsed,
      };
    }

    return {
      content,
      model: modelUsed,
      usage,
      finishReason,
      retryAfterMs: retryAfterHeaderMs,
      attempts: attemptsUsed,
    };
  }

  return {
    error: 'LLM request failed.',
    status: null,
    attempts: attemptsUsed,
  };
}

/**
 * Ask the LLM for JSON matching a zod schema.
 * - Skips calling the model if contentHash matches previousHash.
 * - Trims long page text before sending.
 * - If finish_reason === "length", waits >= 60s (or Retry-After if larger) before retrying ONCE;
 *   returns { error: "Output truncated (finish_reason length)" } if still truncated.
 * - If JSON/schema validation fails (and not truncated), retries ONCE immediately.
 * - Never allows more than 2 total HTTP attempts per record.
 */
export async function callLlmJson({
  text = '',
  prompt = '',
  schema,
  postValidate = null,
  contentHash = null,
  previousHash = null,
  maxChars = DEFAULT_MAX_TEXT_CHARS,
  temperature = 0,
  systemPrompt = SYSTEM_PROMPT_JSON,
  truncationWaitMs = DEFAULT_TRUNCATION_WAIT_MS,
  validationRetryWaitMs = 0,
  initialWaitMs = 0,
  sleepImpl = defaultSleep,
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

  const MAX_TOTAL_ATTEMPTS = 2;
  let attemptsUsed = 0;

  async function validateAttempt(rawContent, attemptNum) {
    const check = validateWithSchema(rawContent, schema);
    if (!check.ok) {
      return {
        ok: false,
        error: check.error,
        retryFeedback: `Your previous response was invalid (${check.error}). Return JSON only matching the requested structure. Use null when the text does not state a value. Never guess.`,
      };
    }
    if (typeof postValidate === 'function') {
      return await postValidate(check.data, attemptNum);
    }
    return { ok: true, data: check.data };
  }

  // Attempt 1
  const firstRes = await callLLM(messages, {
    temperature,
    maxAttempts: MAX_TOTAL_ATTEMPTS,
    preWaitMs: initialWaitMs,
    sleepImpl,
    ...llmOptions,
  });
  attemptsUsed += firstRes.attempts ?? 1;

  if (firstRes.error) {
    return { error: firstRes.error, status: firstRes.status ?? null };
  }

  // Path A: truncated output (finish_reason === "length")
  if (firstRes.finishReason === 'length') {
    if (attemptsUsed >= MAX_TOTAL_ATTEMPTS) {
      return { error: 'Output truncated (finish_reason length)' };
    }

    const waitMs = Math.max(truncationWaitMs, firstRes.retryAfterMs || 0);
    await sleepImpl(waitMs);

    const secondRes = await callLLM(messages, {
      temperature,
      maxAttempts: MAX_TOTAL_ATTEMPTS - attemptsUsed,
      preWaitMs: waitMs,
      sleepImpl,
      ...llmOptions,
    });
    if (secondRes.error) {
      return { error: secondRes.error, status: secondRes.status ?? null };
    }
    if (secondRes.finishReason === 'length') {
      return { error: 'Output truncated (finish_reason length)' };
    }

    const secondCheck = await validateAttempt(secondRes.content, 2);
    if (secondCheck.ok) {
      return { data: secondCheck.data, meta: secondCheck.meta };
    }
    return {
      error: secondCheck.finalError || `LLM JSON validation failed after retry: ${secondCheck.error}`,
      meta: secondCheck.meta,
    };
  }

  // Path B: validate JSON + postValidate, retrying ONCE on failure
  const firstCheck = await validateAttempt(firstRes.content, 1);
  if (firstCheck.ok) {
    return { data: firstCheck.data, meta: firstCheck.meta };
  }

  if (attemptsUsed >= MAX_TOTAL_ATTEMPTS) {
    return {
      error: firstCheck.finalError || `LLM JSON validation failed: ${firstCheck.error}`,
      meta: firstCheck.meta,
    };
  }

  if (validationRetryWaitMs > 0) {
    await sleepImpl(validationRetryWaitMs);
  }

  const retryMessages = [
    ...messages,
    { role: 'assistant', content: firstRes.content },
    {
      role: 'user',
      content:
        firstCheck.retryFeedback ||
        `Your previous response was invalid (${firstCheck.error}). Return JSON only matching the requested structure. Use null when the text does not state a value. Never guess.`,
    },
  ];

  const secondRes = await callLLM(retryMessages, {
    temperature,
    maxAttempts: MAX_TOTAL_ATTEMPTS - attemptsUsed,
    preWaitMs: validationRetryWaitMs,
    sleepImpl,
    ...llmOptions,
  });
  if (secondRes.error) {
    return { error: secondRes.error, status: secondRes.status ?? null };
  }
  if (secondRes.finishReason === 'length') {
    return { error: 'Output truncated (finish_reason length)' };
  }

  const secondCheck = await validateAttempt(secondRes.content, 2);
  if (secondCheck.ok) {
    return { data: secondCheck.data, meta: secondCheck.meta };
  }

  return {
    error: secondCheck.finalError || `LLM JSON validation failed after retry: ${secondCheck.error}`,
    meta: secondCheck.meta,
  };
}
