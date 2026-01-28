import { describe, it, expect } from "vitest";
import {
  generateId,
  generateApiKey,
  hashApiKey,
  getKeyPrefix,
  truncateContent,
  normalizeEmail,
  extractDomain,
  isValidEmail,
  isValidIp,
} from "../src/utils/helpers.js";

describe("Helpers", () => {
  describe("generateId", () => {
    it("should generate an ID without prefix", () => {
      const id = generateId();
      expect(id).toHaveLength(21);
    });

    it("should generate an ID with prefix", () => {
      const id = generateId("req");
      expect(id.startsWith("req_")).toBe(true);
      expect(id.length).toBeGreaterThan(21);
    });
  });

  describe("generateApiKey", () => {
    it("should generate a key starting with sf_", () => {
      const key = generateApiKey();
      expect(key.startsWith("sf_")).toBe(true);
    });

    it("should generate unique keys", () => {
      const key1 = generateApiKey();
      const key2 = generateApiKey();
      expect(key1).not.toBe(key2);
    });
  });

  describe("hashApiKey", () => {
    it("should hash the same key consistently", () => {
      const key = "sf_testkey123";
      const hash1 = hashApiKey(key);
      const hash2 = hashApiKey(key);
      expect(hash1).toBe(hash2);
    });

    it("should produce different hashes for different keys", () => {
      const hash1 = hashApiKey("sf_key1");
      const hash2 = hashApiKey("sf_key2");
      expect(hash1).not.toBe(hash2);
    });
  });

  describe("getKeyPrefix", () => {
    it("should return first 8 characters", () => {
      expect(getKeyPrefix("sf_abc123def456")).toBe("sf_abc12");
    });
  });

  describe("truncateContent", () => {
    it("should not truncate short content", () => {
      const content = "Short message";
      expect(truncateContent(content, 200)).toBe(content);
    });

    it("should truncate long content", () => {
      const content = "A".repeat(300);
      const result = truncateContent(content, 200);
      expect(result.length).toBe(203); // 200 + "..."
      expect(result.endsWith("...")).toBe(true);
    });
  });

  describe("normalizeEmail", () => {
    it("should lowercase and trim", () => {
      expect(normalizeEmail("  TEST@Example.COM  ")).toBe("test@example.com");
    });
  });

  describe("extractDomain", () => {
    it("should extract domain from email", () => {
      expect(extractDomain("test@example.com")).toBe("example.com");
    });

    it("should return null for invalid email", () => {
      expect(extractDomain("notanemail")).toBeNull();
    });
  });

  describe("isValidEmail", () => {
    it("should validate correct emails", () => {
      expect(isValidEmail("test@example.com")).toBe(true);
      expect(isValidEmail("user.name@domain.co.uk")).toBe(true);
    });

    it("should reject invalid emails", () => {
      expect(isValidEmail("notanemail")).toBe(false);
      expect(isValidEmail("@example.com")).toBe(false);
      expect(isValidEmail("test@")).toBe(false);
    });
  });

  describe("isValidIp", () => {
    it("should validate IPv4 addresses", () => {
      expect(isValidIp("192.168.1.1")).toBe(true);
      expect(isValidIp("8.8.8.8")).toBe(true);
    });

    it("should reject invalid IPs", () => {
      expect(isValidIp("notanip")).toBe(false);
      expect(isValidIp("192.168.1")).toBe(false);
    });
  });
});
