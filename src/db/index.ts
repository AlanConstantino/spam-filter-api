import fs from "fs";
import path from "path";
import { ApiKey, RequestLog, Database, PLAN_LIMITS } from "./schema.js";

let db: Database = {
  api_keys: [],
  request_logs: [],
};

let dbPath: string = "";
let saveTimeout: NodeJS.Timeout | null = null;

function getDbPath(): string {
  if (!dbPath) {
    const configuredPath = process.env.DATABASE_URL || "./data/spam-filter.json";
    dbPath = configuredPath;
  }
  return dbPath;
}

function loadDb(): void {
  const filePath = getDbPath();
  const dir = path.dirname(filePath);

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (fs.existsSync(filePath)) {
    try {
      const data = fs.readFileSync(filePath, "utf-8");
      db = JSON.parse(data);
    } catch (error) {
      console.error("Error loading database, starting fresh:", error);
      db = { api_keys: [], request_logs: [] };
    }
  }
}

function saveDb(): void {
  // Debounce saves to avoid excessive disk writes
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }

  saveTimeout = setTimeout(() => {
    try {
      const filePath = getDbPath();
      fs.writeFileSync(filePath, JSON.stringify(db, null, 2));
    } catch (error) {
      console.error("Error saving database:", error);
    }
  }, 100);
}

function saveSyncDb(): void {
  try {
    const filePath = getDbPath();
    fs.writeFileSync(filePath, JSON.stringify(db, null, 2));
  } catch (error) {
    console.error("Error saving database:", error);
  }
}

export function getDb(): Database {
  return db;
}

export function initDb(): void {
  loadDb();
}

export function closeDb(): void {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  saveSyncDb();
}

// API Key operations
export function createApiKey(
  id: string,
  keyHash: string,
  keyPrefix: string,
  userEmail: string,
  plan: string = "free"
): ApiKey {
  const now = new Date();
  const monthResetAt = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();

  const apiKey: ApiKey = {
    id,
    key_hash: keyHash,
    key_prefix: keyPrefix,
    user_email: userEmail,
    plan: plan as ApiKey["plan"],
    requests_this_month: 0,
    month_reset_at: monthResetAt,
    created_at: now.toISOString(),
    last_used_at: null,
  };

  db.api_keys.push(apiKey);
  saveDb();

  return apiKey;
}

export function getApiKeyByHash(keyHash: string): ApiKey | null {
  return db.api_keys.find((k) => k.key_hash === keyHash) || null;
}

export function getApiKeyById(id: string): ApiKey | null {
  return db.api_keys.find((k) => k.id === id) || null;
}

export function getApiKeysByEmail(email: string): ApiKey[] {
  return db.api_keys.filter((k) => k.user_email === email);
}

export function incrementRequestCount(keyId: string): void {
  const apiKey = db.api_keys.find((k) => k.id === keyId);
  if (!apiKey) return;

  const now = new Date();
  const resetAt = new Date(apiKey.month_reset_at);

  if (now >= resetAt) {
    const newResetAt = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
    apiKey.requests_this_month = 1;
    apiKey.month_reset_at = newResetAt;
  } else {
    apiKey.requests_this_month++;
  }

  apiKey.last_used_at = now.toISOString();
  saveDb();
}

export function isWithinRateLimit(apiKey: ApiKey): boolean {
  const limit = PLAN_LIMITS[apiKey.plan] || PLAN_LIMITS.free;
  const now = new Date();
  const resetAt = new Date(apiKey.month_reset_at);

  if (now >= resetAt) {
    return true;
  }

  return apiKey.requests_this_month < limit;
}

export function deleteApiKey(id: string): boolean {
  const index = db.api_keys.findIndex((k) => k.id === id);
  if (index === -1) return false;

  db.api_keys.splice(index, 1);
  // Also remove associated request logs
  db.request_logs = db.request_logs.filter((r) => r.api_key_id !== id);
  saveDb();

  return true;
}

// Request log operations
export function logRequest(
  id: string,
  apiKeyId: string,
  spam: boolean,
  score: number,
  reasons: string[] | null,
  contentPreview: string | null,
  ip: string | null
): void {
  const requestLog: RequestLog = {
    id,
    api_key_id: apiKeyId,
    spam,
    score,
    reasons,
    content_preview: contentPreview,
    ip,
    created_at: new Date().toISOString(),
  };

  db.request_logs.push(requestLog);

  // Keep only last 10000 request logs to prevent unbounded growth
  if (db.request_logs.length > 10000) {
    db.request_logs = db.request_logs.slice(-10000);
  }

  saveDb();
}

export function getRequestLogs(
  apiKeyId: string,
  limit: number = 100,
  offset: number = 0
): RequestLog[] {
  const logs = db.request_logs
    .filter((r) => r.api_key_id === apiKeyId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return logs.slice(offset, offset + limit);
}

export function getUsageStats(apiKeyId: string): {
  totalRequests: number;
  spamDetected: number;
  requestsThisMonth: number;
} {
  const logs = db.request_logs.filter((r) => r.api_key_id === apiKeyId);
  const apiKey = getApiKeyById(apiKeyId);

  return {
    totalRequests: logs.length,
    spamDetected: logs.filter((r) => r.spam).length,
    requestsThisMonth: apiKey?.requests_this_month || 0,
  };
}

export { ApiKey, RequestLog, PLAN_LIMITS };
