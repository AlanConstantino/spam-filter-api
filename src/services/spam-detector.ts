import { runQuickChecks, QuickCheckResult } from "./quick-checks.js";
import { classifyWithAI, isOpenAIConfigured, AIClassificationResult } from "./openai.js";

export interface SpamCheckInput {
  content: string;
  email?: string;
  ip?: string;
  name?: string;
}

export interface SpamCheckResult {
  spam: boolean;
  score: number;
  reasons: string[];
  requestId: string;
}

// Threshold for quick check to skip AI (clear spam)
const QUICK_CHECK_HIGH_CONFIDENCE = 0.8;

// Threshold for quick check to skip AI (clearly not spam)
const QUICK_CHECK_LOW_CONFIDENCE = 0.1;

export async function detectSpam(
  input: SpamCheckInput,
  requestId: string
): Promise<SpamCheckResult> {
  // Layer 1: Quick checks (pattern matching, disposable emails, etc.)
  const quickResult = runQuickChecks(
    input.content,
    input.email,
    input.ip,
    input.name
  );

  // If quick checks are highly confident (clear spam), skip AI
  if (quickResult.score >= QUICK_CHECK_HIGH_CONFIDENCE) {
    return {
      spam: true,
      score: quickResult.score,
      reasons: quickResult.reasons,
      requestId,
    };
  }

  // If quick checks are very low (clearly not spam) and no suspicious patterns, skip AI
  if (quickResult.score <= QUICK_CHECK_LOW_CONFIDENCE && quickResult.reasons.length === 0) {
    return {
      spam: false,
      score: quickResult.score,
      reasons: [],
      requestId,
    };
  }

  // Layer 2: AI classification
  let aiResult: AIClassificationResult | null = null;

  if (isOpenAIConfigured()) {
    try {
      aiResult = await classifyWithAI(input.content, input.email, input.name);
    } catch (error) {
      console.error("AI classification failed, falling back to quick checks:", error);
    }
  }

  // Combine results
  if (aiResult) {
    // Merge reasons from both checks
    const allReasons = [...new Set([...quickResult.reasons, ...aiResult.reasons])];

    // Weight the scores: AI is more trusted but quick checks have value
    // If both agree, use the higher confidence
    // If they disagree, weight AI more heavily (0.7) vs quick checks (0.3)
    const combinedScore = aiResult.score * 0.7 + quickResult.score * 0.3;

    return {
      spam: combinedScore >= 0.5,
      score: Math.round(combinedScore * 100) / 100, // Round to 2 decimals
      reasons: allReasons,
      requestId,
    };
  }

  // Fallback to quick check results if AI is not available
  return {
    spam: quickResult.score >= 0.5,
    score: quickResult.score,
    reasons: quickResult.reasons,
    requestId,
  };
}
