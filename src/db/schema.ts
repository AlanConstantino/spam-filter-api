export interface ApiKey {
  id: string;
  key_hash: string;
  key_prefix: string;
  user_email: string;
  plan: "free" | "starter" | "pro";
  requests_this_month: number;
  month_reset_at: string;
  created_at: string;
  last_used_at: string | null;
}

export interface RequestLog {
  id: string;
  api_key_id: string;
  spam: boolean;
  score: number;
  reasons: string[] | null;
  content_preview: string | null;
  ip: string | null;
  created_at: string;
}

export interface Database {
  api_keys: ApiKey[];
  request_logs: RequestLog[];
}

export const PLAN_LIMITS: Record<string, number> = {
  free: 100,
  starter: 1000,
  pro: 10000,
};
