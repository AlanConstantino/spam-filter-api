import OpenAI from "openai";

export interface AIClassificationResult {
  spam: boolean;
  score: number;
  reasons: string[];
}

let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "OPENAI_API_KEY environment variable is required. Add it to your .env file."
      );
    }
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}

const SYSTEM_PROMPT = `You are a spam classifier for form submissions. Analyze the following form submission and determine if it's spam.

Consider these spam indicators:
- Promotional content and advertising
- Phishing attempts
- Gibberish or random text
- Suspicious or malicious links
- Pharmaceutical spam
- SEO spam
- Financial/crypto scams
- Adult content
- Prize/lottery scams
- Excessive urgency tactics

Also consider these as legitimate:
- Genuine inquiries about products/services
- Bug reports or feedback
- Professional business communications
- Questions from potential customers

Return ONLY valid JSON in this exact format (no markdown, no explanation):
{"spam": boolean, "score": number between 0-1, "reasons": ["reason1", "reason2"]}

The score should reflect your confidence: 0.0 = definitely not spam, 1.0 = definitely spam.
Keep reasons short and descriptive (2-3 words each). Use empty array if not spam.`;

export async function classifyWithAI(
  content: string,
  email?: string,
  name?: string
): Promise<AIClassificationResult> {
  const client = getOpenAIClient();

  // Build the user message with all available info
  let userMessage = `Content: ${content}`;
  if (email) {
    userMessage += `\nEmail: ${email}`;
  }
  if (name) {
    userMessage += `\nName: ${name}`;
  }

  try {
    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
      temperature: 0.1, // Low temperature for consistent classification
      max_tokens: 150,
    });

    const responseText = response.choices[0]?.message?.content?.trim();

    if (!responseText) {
      throw new Error("Empty response from OpenAI");
    }

    // Parse the JSON response
    const parsed = JSON.parse(responseText) as {
      spam: boolean;
      score: number;
      reasons: string[];
    };

    // Validate the response structure
    if (
      typeof parsed.spam !== "boolean" ||
      typeof parsed.score !== "number" ||
      !Array.isArray(parsed.reasons)
    ) {
      throw new Error("Invalid response structure from OpenAI");
    }

    return {
      spam: parsed.spam,
      score: Math.max(0, Math.min(1, parsed.score)), // Clamp to 0-1
      reasons: parsed.reasons.map((r) => String(r)),
    };
  } catch (error) {
    // If OpenAI fails, log the error and return a safe default
    console.error("OpenAI classification error:", error);

    // Re-throw if it's a configuration error
    if (
      error instanceof Error &&
      error.message.includes("OPENAI_API_KEY")
    ) {
      throw error;
    }

    // For other errors, return a neutral result that indicates AI couldn't classify
    return {
      spam: false,
      score: 0.5, // Uncertain
      reasons: ["ai_classification_unavailable"],
    };
  }
}

export function isOpenAIConfigured(): boolean {
  return !!process.env.OPENAI_API_KEY;
}
