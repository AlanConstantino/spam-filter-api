import { Hono } from "hono";
import { z } from "zod";
import { detectSpam } from "../services/spam-detector.js";
import { authMiddleware } from "../middleware/auth.js";
import { incrementRequestCount, logRequest } from "../db/index.js";
import { generateId, truncateContent } from "../utils/helpers.js";
import { getClientIp } from "../middleware/rate-limit.js";

const checkRoutes = new Hono();

// Request validation schema
const checkRequestSchema = z.object({
  content: z.string().min(1, "Content is required").max(10000, "Content too long (max 10000 chars)"),
  email: z.string().email().optional(),
  ip: z.string().optional(),
  name: z.string().max(200).optional(),
});

// POST /api/v1/check - Main spam detection endpoint
checkRoutes.post("/", authMiddleware, async (c) => {
  const startTime = Date.now();

  // Parse and validate request body
  let body: z.infer<typeof checkRequestSchema>;
  try {
    const rawBody = await c.req.json();
    body = checkRequestSchema.parse(rawBody);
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

  // Get the API key from context (set by auth middleware)
  const apiKey = c.get("apiKey");

  // Generate request ID
  const requestId = generateId("req");

  // Use the IP from the request body, or fall back to client IP
  const ip = body.ip || getClientIp(c);

  try {
    // Run spam detection
    const result = await detectSpam(
      {
        content: body.content,
        email: body.email,
        ip: ip,
        name: body.name,
      },
      requestId
    );

    // Increment request count for this API key
    incrementRequestCount(apiKey.id);

    // Log the request
    logRequest(
      requestId,
      apiKey.id,
      result.spam,
      result.score,
      result.reasons,
      truncateContent(body.content),
      ip
    );

    // Calculate response time
    const responseTime = Date.now() - startTime;

    // Add timing header for performance monitoring
    c.header("X-Response-Time", `${responseTime}ms`);

    return c.json({
      spam: result.spam,
      score: result.score,
      reasons: result.reasons,
      requestId: result.requestId,
    });
  } catch (error) {
    console.error("Spam detection error:", error);

    // Still log the failed request
    logRequest(
      requestId,
      apiKey.id,
      false,
      0,
      ["error"],
      truncateContent(body.content),
      ip
    );

    return c.json(
      {
        error: "Spam detection failed",
        message: error instanceof Error ? error.message : "Unknown error",
        requestId,
      },
      500
    );
  }
});

export { checkRoutes };
