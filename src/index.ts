import "dotenv/config";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { checkRoutes } from "./routes/check.js";
import { keysRoutes } from "./routes/keys.js";
import { ipRateLimitMiddleware } from "./middleware/rate-limit.js";
import { initDb, closeDb } from "./db/index.js";
import { isOpenAIConfigured } from "./services/openai.js";

const app = new Hono();

// Global middleware
app.use("*", logger());
app.use("*", cors());
app.use("*", ipRateLimitMiddleware);

// Health check endpoint
app.get("/", (c) => {
  return c.json({
    name: "Spam Filter API",
    version: "1.0.0",
    status: "healthy",
    aiEnabled: isOpenAIConfigured(),
  });
});

app.get("/health", (c) => {
  return c.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    aiEnabled: isOpenAIConfigured(),
  });
});

// API routes
app.route("/api/v1/check", checkRoutes);
app.route("/api/v1/keys", keysRoutes);

// 404 handler
app.notFound((c) => {
  return c.json(
    {
      error: "Not found",
      message: "The requested endpoint does not exist",
    },
    404
  );
});

// Error handler
app.onError((err, c) => {
  console.error("Unhandled error:", err);
  return c.json(
    {
      error: "Internal server error",
      message: process.env.NODE_ENV === "development" ? err.message : "An unexpected error occurred",
    },
    500
  );
});

// Startup checks
function checkEnvironment() {
  const warnings: string[] = [];

  if (!process.env.OPENAI_API_KEY) {
    warnings.push("OPENAI_API_KEY not set - AI classification will be disabled, only pattern matching will work");
  }

  return warnings;
}

// Initialize database
function init() {
  console.log("Initializing database...");
  initDb();
  console.log("Database initialized");
}

// Graceful shutdown
function shutdown() {
  console.log("\nShutting down...");
  closeDb();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// Start server
const PORT = parseInt(process.env.PORT || "3000", 10);

console.log("\n=== Spam Filter API ===\n");

// Check environment
const warnings = checkEnvironment();
if (warnings.length > 0) {
  console.log("Warnings:");
  warnings.forEach((w) => console.log(`  - ${w}`));
  console.log("");
}

// Initialize
init();

// Start
serve(
  {
    fetch: app.fetch,
    port: PORT,
  },
  (info) => {
    console.log(`Server running on http://localhost:${info.port}`);
    console.log(`Health check: http://localhost:${info.port}/health`);
    console.log(`\nAPI Endpoints:`);
    console.log(`  POST /api/v1/check       - Check content for spam`);
    console.log(`  POST /api/v1/keys        - Create new API key`);
    console.log(`  POST /api/v1/keys/lookup - Look up keys by email`);
    console.log(`  GET  /api/v1/keys/:id/stats - Get usage stats`);
    console.log(`  DELETE /api/v1/keys/:id  - Delete an API key`);
    console.log("");
  }
);

export default app;
