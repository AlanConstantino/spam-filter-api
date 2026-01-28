import { Hono } from "hono";
import { z } from "zod";
import {
  createApiKey,
  getApiKeysByEmail,
  getUsageStats,
  deleteApiKey,
  getApiKeyById,
  PLAN_LIMITS,
} from "../db/index.js";
import {
  generateId,
  generateApiKey,
  hashApiKey,
  getKeyPrefix,
  isValidEmail,
  normalizeEmail,
} from "../utils/helpers.js";

const keysRoutes = new Hono();

// Request validation schemas
const createKeySchema = z.object({
  email: z.string().email("Valid email is required"),
  plan: z.enum(["free", "starter", "pro"]).optional().default("free"),
});

const lookupKeySchema = z.object({
  email: z.string().email("Valid email is required"),
});

// POST /api/v1/keys - Create a new API key
keysRoutes.post("/", async (c) => {
  let body: z.infer<typeof createKeySchema>;
  try {
    const rawBody = await c.req.json();
    body = createKeySchema.parse(rawBody);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json(
        {
          error: "Validation error",
          details: error.errors.map((e) => ({
            field: e.path.join("."),
            message: e.message,
          })),
        },
        400
      );
    }
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const email = normalizeEmail(body.email);

  // Check if user already has a key (for simplicity, limit to 3 keys per email)
  const existingKeys = getApiKeysByEmail(email);
  if (existingKeys.length >= 3) {
    return c.json(
      {
        error: "Key limit reached",
        message: "You can only have up to 3 API keys per email address",
      },
      400
    );
  }

  // Generate new API key
  const rawKey = generateApiKey();
  const keyHash = hashApiKey(rawKey);
  const keyPrefix = getKeyPrefix(rawKey);
  const keyId = generateId("key");

  try {
    const apiKey = createApiKey(keyId, keyHash, keyPrefix, email, body.plan);

    return c.json(
      {
        success: true,
        key: rawKey, // Only returned once! User must save this.
        keyPrefix: keyPrefix,
        plan: apiKey.plan,
        monthlyLimit: PLAN_LIMITS[apiKey.plan],
        message:
          "Save this API key securely - it will only be shown once!",
      },
      201
    );
  } catch (error) {
    console.error("Error creating API key:", error);
    return c.json(
      {
        error: "Failed to create API key",
        message: "An internal error occurred",
      },
      500
    );
  }
});

// POST /api/v1/keys/lookup - Look up keys by email (returns prefixes only)
keysRoutes.post("/lookup", async (c) => {
  let body: z.infer<typeof lookupKeySchema>;
  try {
    const rawBody = await c.req.json();
    body = lookupKeySchema.parse(rawBody);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json(
        {
          error: "Validation error",
          details: error.errors.map((e) => ({
            field: e.path.join("."),
            message: e.message,
          })),
        },
        400
      );
    }
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const email = normalizeEmail(body.email);
  const keys = getApiKeysByEmail(email);

  return c.json({
    email,
    keys: keys.map((k) => ({
      id: k.id,
      keyPrefix: k.key_prefix,
      plan: k.plan,
      requestsThisMonth: k.requests_this_month,
      monthlyLimit: PLAN_LIMITS[k.plan],
      createdAt: k.created_at,
      lastUsedAt: k.last_used_at,
    })),
  });
});

// GET /api/v1/keys/:id/stats - Get usage stats for a key
keysRoutes.get("/:id/stats", async (c) => {
  const keyId = c.req.param("id");

  const apiKey = getApiKeyById(keyId);
  if (!apiKey) {
    return c.json({ error: "API key not found" }, 404);
  }

  const stats = getUsageStats(keyId);

  return c.json({
    keyId,
    keyPrefix: apiKey.key_prefix,
    plan: apiKey.plan,
    stats: {
      totalRequests: stats.totalRequests,
      spamDetected: stats.spamDetected,
      requestsThisMonth: stats.requestsThisMonth,
      monthlyLimit: PLAN_LIMITS[apiKey.plan],
      remainingThisMonth: Math.max(
        0,
        PLAN_LIMITS[apiKey.plan] - stats.requestsThisMonth
      ),
    },
  });
});

// DELETE /api/v1/keys/:id - Delete an API key
keysRoutes.delete("/:id", async (c) => {
  const keyId = c.req.param("id");

  const apiKey = getApiKeyById(keyId);
  if (!apiKey) {
    return c.json({ error: "API key not found" }, 404);
  }

  const deleted = deleteApiKey(keyId);

  if (deleted) {
    return c.json({ success: true, message: "API key deleted" });
  } else {
    return c.json({ error: "Failed to delete API key" }, 500);
  }
});

export { keysRoutes };
