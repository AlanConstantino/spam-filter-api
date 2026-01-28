import { extractDomain } from "../utils/helpers.js";

export interface QuickCheckResult {
  isSpam: boolean;
  score: number;
  reasons: string[];
}

// Disposable email domains (common ones)
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "throwaway.email",
  "temp-mail.org",
  "10minutemail.com",
  "fakeinbox.com",
  "trashmail.com",
  "mailnesia.com",
  "yopmail.com",
  "getnada.com",
  "dispostable.com",
  "maildrop.cc",
  "mailcatch.com",
  "mintemail.com",
  "mytrashmail.com",
  "sharklasers.com",
  "spamgourmet.com",
  "spambox.us",
  "tempr.email",
]);

// Spam patterns with weights
const SPAM_PATTERNS: Array<{ pattern: RegExp; reason: string; weight: number }> = [
  // Pharmaceutical spam
  { pattern: /\b(viagra|cialis|levitra|pharmacy|pills?|medication)\b/i, reason: "pharmaceutical_spam", weight: 0.7 },

  // Money/prize scams
  { pattern: /\b(lottery|winner?|won|claim|prize|million|billion)\b.*\b(dollar|usd|\$|£|€)\b/i, reason: "prize_scam", weight: 0.8 },
  { pattern: /\bcongratulations?\b.*\b(won|winner?|selected)\b/i, reason: "prize_scam", weight: 0.7 },

  // SEO spam
  { pattern: /\b(seo|ranking|backlink|google|search engine)\b.*\b(guaranteed?|#1|first page)\b/i, reason: "seo_spam", weight: 0.7 },
  { pattern: /\bguaranteed?\s+(traffic|ranking|results?)\b/i, reason: "seo_spam", weight: 0.6 },

  // Financial spam
  { pattern: /\b(bitcoin|crypto|invest(ment)?|forex|trading)\b.*\b(profit|earn|make money)\b/i, reason: "financial_spam", weight: 0.6 },
  { pattern: /\bmake\s+\$?\d+[,\d]*\s*(per|a|each)\s*(day|week|month)\b/i, reason: "financial_spam", weight: 0.8 },

  // Adult content
  { pattern: /\b(adult|xxx|porn|sex|dating|hookup|singles?)\b/i, reason: "adult_content", weight: 0.5 },

  // Urgency tactics
  { pattern: /\b(urgent|act now|limited time|expires?|hurry|immediately)\b/i, reason: "urgency_tactics", weight: 0.3 },
  { pattern: /\bdon'?t miss\b/i, reason: "urgency_tactics", weight: 0.2 },

  // Suspicious links
  { pattern: /\b(click\s+here|visit\s+(now|today))\b/i, reason: "suspicious_call_to_action", weight: 0.4 },
  { pattern: /bit\.ly|tinyurl|t\.co|goo\.gl|ow\.ly/i, reason: "url_shortener", weight: 0.3 },

  // Generic spam indicators
  { pattern: /\bfree\b.*\b(gift|offer|trial|download)\b/i, reason: "free_offer_spam", weight: 0.4 },
  { pattern: /\bunsubscribe\b/i, reason: "mass_email_indicator", weight: 0.2 },

  // Gibberish detection (repeated characters)
  { pattern: /(.)\1{4,}/i, reason: "suspicious_patterns", weight: 0.4 },

  // All caps (shouting)
  { pattern: /[A-Z]{10,}/, reason: "excessive_caps", weight: 0.3 },

  // Excessive punctuation
  { pattern: /[!?]{3,}/, reason: "excessive_punctuation", weight: 0.3 },

  // Nigerian prince type scams
  { pattern: /\b(prince|royal|inheritance|beneficiary|deceased)\b.*\b(million|fund|money|transfer)\b/i, reason: "advance_fee_scam", weight: 0.8 },
];

// IP-based checks (placeholder for known bad IPs)
const BLACKLISTED_IPS = new Set<string>([
  // Add known spam IPs here
]);

export function runQuickChecks(
  content: string,
  email?: string,
  ip?: string,
  name?: string
): QuickCheckResult {
  const reasons: string[] = [];
  let totalWeight = 0;
  let matchCount = 0;

  // Check content against spam patterns
  for (const { pattern, reason, weight } of SPAM_PATTERNS) {
    if (pattern.test(content)) {
      if (!reasons.includes(reason)) {
        reasons.push(reason);
      }
      totalWeight += weight;
      matchCount++;
    }
  }

  // Also check name if provided
  if (name) {
    for (const { pattern, reason, weight } of SPAM_PATTERNS) {
      if (pattern.test(name)) {
        if (!reasons.includes(reason)) {
          reasons.push(reason);
        }
        totalWeight += weight * 0.5; // Lower weight for name matches
        matchCount++;
      }
    }
  }

  // Check for disposable email
  if (email) {
    const domain = extractDomain(email);
    if (domain && DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
      reasons.push("disposable_email");
      totalWeight += 0.5;
      matchCount++;
    }
  }

  // Check for blacklisted IP
  if (ip && BLACKLISTED_IPS.has(ip)) {
    reasons.push("blacklisted_ip");
    totalWeight += 0.8;
    matchCount++;
  }

  // Check for too many URLs
  const urlCount = (content.match(/https?:\/\/[^\s]+/gi) || []).length;
  if (urlCount > 3) {
    reasons.push("excessive_urls");
    totalWeight += 0.4;
    matchCount++;
  }

  // Calculate score (cap at 1.0)
  const score = Math.min(totalWeight, 1.0);

  // Consider it spam if score is above threshold or strong indicators
  const isSpam = score >= 0.6;

  return {
    isSpam,
    score,
    reasons,
  };
}

export function isDisposableEmail(email: string): boolean {
  const domain = extractDomain(email);
  return domain ? DISPOSABLE_EMAIL_DOMAINS.has(domain) : false;
}
