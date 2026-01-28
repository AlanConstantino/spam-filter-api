import { Context, Next } from "hono";
import { getApiKeyByHash, isWithinRateLimit, ApiKey } from "../db/index.js";
import { hashApiKey } from "../utils/helpers.js";

// Extend Hono's context to include our custom properties
declare module "hono" {
  interface ContextVariableMap {
    apiKey: ApiKey;
  }
}

export async function authMiddleware(c: Context, next: Next) {
  const apiKeyHeader = c.req.header("X-API-Key");

  if (!apiKeyHeader) {
    return c.json(
      {
        error: "Missing API key",
        message: "Please provide your API key in the X-API-Key header",
      },
      401
    );
  }

  // Validate API key format
  if (!apiKeyHeader.startsWith("sf_") || apiKeyHeader.length < 10) {
    return c.json(
      {
        error: "Invalid API key format",
        message: "API key should start with 'sf_' and be at least 10 characters",
      },
      401
    );
  }

  // Look up the API key
  const keyHash = hashApiKey(apiKeyHeader);
  const apiKey = getApiKeyByHash(keyHash);

  if (!apiKey) {
    return c.json(
      {
        error: "Invalid API key",
        message: "The provided API key is not valid",
      },
      401
    );
  }

  // Check rate limit
  if (!isWithinRateLimit(apiKey)) {
    return c.json(
      {
        error: "Rate limit exceeded",
        message: `You have exceeded your monthly limit of ${apiKey.plan} plan. Please upgrade or wait until next month.`,
        plan: apiKey.plan,
        requestsThisMonth: apiKey.requests_this_month,
      },
      429
    );
  }

  // Store API key info in context for later use
  c.set("apiKey", apiKey);

  await next();
}
