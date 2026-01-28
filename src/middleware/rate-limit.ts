import { Context, Next } from "hono";

// Simple in-memory rate limiter for IP-based rate limiting
// This is separate from the API key monthly limits

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const ipRateLimits = new Map<string, RateLimitEntry>();

// Default: 60 requests per minute per IP
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 60;

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of ipRateLimits.entries()) {
    if (entry.resetAt < now) {
      ipRateLimits.delete(ip);
    }
  }
}, 60 * 1000); // Clean up every minute

export function getClientIp(c: Context): string {
  // Check common proxy headers
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  const realIp = c.req.header("x-real-ip");
  if (realIp) {
    return realIp;
  }

  // Fallback to a default (in production, this would be the actual IP)
  return "unknown";
}

export async function ipRateLimitMiddleware(c: Context, next: Next) {
  const ip = getClientIp(c);
  const now = Date.now();

  let entry = ipRateLimits.get(ip);

  if (!entry || entry.resetAt < now) {
    // Start a new window
    entry = {
      count: 1,
      resetAt: now + WINDOW_MS,
    };
    ipRateLimits.set(ip, entry);
  } else {
    entry.count++;
  }

  // Add rate limit headers
  c.header("X-RateLimit-Limit", String(MAX_REQUESTS));
  c.header("X-RateLimit-Remaining", String(Math.max(0, MAX_REQUESTS - entry.count)));
  c.header("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

  if (entry.count > MAX_REQUESTS) {
    return c.json(
      {
        error: "Too many requests",
        message: "You have exceeded the rate limit. Please slow down.",
        retryAfter: Math.ceil((entry.resetAt - now) / 1000),
      },
      429
    );
  }

  await next();
}
