import { describe, it, expect } from "vitest";
import { runQuickChecks, isDisposableEmail } from "../src/services/quick-checks.js";

describe("Quick Checks", () => {
  describe("runQuickChecks", () => {
    it("should detect pharmaceutical spam", () => {
      const result = runQuickChecks("Buy cheap viagra now! Best prices!");
      expect(result.isSpam).toBe(true);
      expect(result.reasons).toContain("pharmaceutical_spam");
      expect(result.score).toBeGreaterThan(0.5);
    });

    it("should detect prize/lottery scams", () => {
      const result = runQuickChecks(
        "Congratulations! You have won $1,000,000! Click here to claim your prize!"
      );
      expect(result.isSpam).toBe(true);
      expect(result.reasons).toContain("prize_scam");
    });

    it("should detect SEO spam", () => {
      const result = runQuickChecks(
        "Get guaranteed traffic and ranking results! Best SEO services!"
      );
      expect(result.isSpam).toBe(true);
      expect(result.reasons).toContain("seo_spam");
    });

    it("should detect financial/crypto spam", () => {
      const result = runQuickChecks(
        "Make $5000 per day with bitcoin trading! Invest now for huge profit!"
      );
      expect(result.isSpam).toBe(true);
      expect(result.reasons).toContain("financial_spam");
    });

    it("should detect excessive URLs", () => {
      const result = runQuickChecks(
        "Check out https://a.com and https://b.com and https://c.com and https://d.com"
      );
      expect(result.reasons).toContain("excessive_urls");
    });

    it("should detect disposable emails", () => {
      const result = runQuickChecks(
        "Normal message here",
        "test@mailinator.com"
      );
      expect(result.reasons).toContain("disposable_email");
    });

    it("should NOT flag legitimate inquiries", () => {
      const result = runQuickChecks(
        "Hi, I'm interested in your services. Can you tell me more about pricing?"
      );
      expect(result.isSpam).toBe(false);
      expect(result.reasons).toHaveLength(0);
    });

    it("should NOT flag bug reports", () => {
      const result = runQuickChecks(
        "I found a bug on your website. The contact form doesn't work on mobile."
      );
      expect(result.isSpam).toBe(false);
      expect(result.reasons).toHaveLength(0);
    });

    it("should NOT flag thank you messages", () => {
      const result = runQuickChecks(
        "Thanks for the great product! Quick question about the subscription options."
      );
      expect(result.isSpam).toBe(false);
    });

    it("should detect excessive caps", () => {
      const result = runQuickChecks("BUY NOW AMAZING VERYLOUDMESSAGE HERE");
      expect(result.reasons).toContain("excessive_caps");
    });

    it("should detect excessive punctuation", () => {
      const result = runQuickChecks("Buy now!!!! Amazing offer!???");
      expect(result.reasons).toContain("excessive_punctuation");
    });
  });

  describe("isDisposableEmail", () => {
    it("should detect mailinator.com", () => {
      expect(isDisposableEmail("test@mailinator.com")).toBe(true);
    });

    it("should detect guerrillamail.com", () => {
      expect(isDisposableEmail("test@guerrillamail.com")).toBe(true);
    });

    it("should detect yopmail.com", () => {
      expect(isDisposableEmail("test@yopmail.com")).toBe(true);
    });

    it("should NOT flag gmail.com", () => {
      expect(isDisposableEmail("test@gmail.com")).toBe(false);
    });

    it("should NOT flag legitimate domains", () => {
      expect(isDisposableEmail("test@company.com")).toBe(false);
    });
  });
});
