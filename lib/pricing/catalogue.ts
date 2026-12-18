
import type { ModelPricing } from "./types";

/**
 * Meterwise model pricing catalogue.
 *
 * Prices are USD per 1 million tokens.
 * Pricing snapshot: December 18, 2026.
 *
 * Quality tiers are provisional routing categories.
 * They are not benchmark-equivalence guarantees.
 *
 * OpenAI cache-write prices below model 30-minute writes.
 * Anthropic cache-write prices below model 5-minute writes.
 *
 * Provider pricing and feature availability can change.
 * Verify provider pricing before production use.
 */

export const MODEL_CATALOGUE: ModelPricing[] = [
  // ---------------- OPENAI ----------------
  {
    id: "gpt-6.3-astra",
    name: "GPT-6.3 Astra",
    provider: "openai",
    qualityTier: "frontier",
    supportedTasks: ["chat", "code_generation", "rag", "agentic"],
    inputPricePerMillion: 8,
    outputPricePerMillion: 40,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.4,
    cacheWritePricePerMillion: 10,
    supportsBatch: true,
    batchInputMultiplier: 0.5,
    batchOutputMultiplier: 0.5,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    verifiedAt: "2026-12-18",
  },
  {
    id: "gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    provider: "openai",
    qualityTier: "mid",
    supportedTasks: ["chat", "classification", "summarisation", "rag"],
    inputPricePerMillion: 2,
    outputPricePerMillion: 10,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.1,
    cacheWritePricePerMillion: 2.5,
    supportsBatch: true,
    batchInputMultiplier: 0.5,
    batchOutputMultiplier: 0.5,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    verifiedAt: "2026-12-18",
  },
  {
    id: "gpt-6.1-terra",
    name: "GPT-6.1 Terra",
    provider: "openai",
    qualityTier: "mid",
    supportedTasks: ["chat", "classification", "summarisation", "rag"],
    inputPricePerMillion: 1,
    outputPricePerMillion: 5,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.05,
    cacheWritePricePerMillion: 1.25,
    supportsBatch: true,
    batchInputMultiplier: 0.5,
    batchOutputMultiplier: 0.5,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    verifiedAt: "2026-12-18",
  },
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    provider: "openai",
    qualityTier: "small",
    supportedTasks: ["chat", "classification", "summarisation"],
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.5,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.01,
    cacheWritePricePerMillion: 0.125,
    supportsBatch: true,
    batchInputMultiplier: 0.5,
    batchOutputMultiplier: 0.5,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    verifiedAt: "2026-12-18",
  },

  // ---------------- ANTHROPIC ----------------
  {
    id: "claude-fable-5-2",
    name: "Claude Fable 5.2",
    provider: "anthropic",
    qualityTier: "frontier",
    supportedTasks: ["chat", "code_generation", "rag", "agentic"],
    inputPricePerMillion: 8,
    outputPricePerMillion: 40,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.2,
    cacheWritePricePerMillion: 10,
    supportsBatch: true,
    batchInputMultiplier: 0.5,
    batchOutputMultiplier: 0.5,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    verifiedAt: "2026-12-18",
  },
  {
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    provider: "anthropic",
    qualityTier: "frontier",
    supportedTasks: ["chat", "code_generation", "rag", "agentic"],
    inputPricePerMillion: 4,
    outputPricePerMillion: 20,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.2,
    cacheWritePricePerMillion: 5,
    supportsBatch: true,
    batchInputMultiplier: 0.5,
    batchOutputMultiplier: 0.5,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    verifiedAt: "2026-12-18",
  },
  {
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    provider: "anthropic",
    qualityTier: "mid",
    supportedTasks: ["chat", "classification", "summarisation", "code_generation", "rag"],
    inputPricePerMillion: 2,
    outputPricePerMillion: 10,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.1,
    cacheWritePricePerMillion: 2.5,
    supportsBatch: true,
    batchInputMultiplier: 0.5,
    batchOutputMultiplier: 0.5,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    verifiedAt: "2026-12-18",
  },

  // ---------------- MISTRAL ----------------
  {
    id: "mistral-large-4",
    name: "Mistral Large 4",
    provider: "mistral",
    qualityTier: "frontier",
    supportedTasks: ["chat", "code_generation", "rag", "agentic"],
    inputPricePerMillion: 0.7,
    outputPricePerMillion: 2.1,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.07,
    supportsBatch: false,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    verifiedAt: "2026-12-18",
  },
  {
    id: "mistral-small-4",
    name: "Mistral Small 4",
    provider: "mistral",
    qualityTier: "mid",
    supportedTasks: ["chat", "classification", "summarisation", "rag"],
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
    supportsCaching: false,
    supportsBatch: false,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    verifiedAt: "2026-12-18",
  },
  {
    id: "ministral-3-3b",
    name: "Ministral 3 3B",
    provider: "mistral",
    qualityTier: "small",
    supportedTasks: ["chat", "classification", "summarisation"],
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.1,
    supportsCaching: false,
    supportsBatch: false,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    verifiedAt: "2026-12-18",
  },

  // ---------------- GROQ ----------------
  {
    id: "openai/gpt-oss-120b",
    name: "GPT-OSS 120B (Groq)",
    provider: "groq",
    qualityTier: "frontier",
    supportedTasks: ["chat", "code_generation", "rag", "agentic"],
    inputPricePerMillion: 0.33,
    outputPricePerMillion: 0.71,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.17,
    supportsBatch: false,
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
    verifiedAt: "2026-12-18",
  },
  {
    id: "openai/gpt-oss-20b",
    name: "GPT-OSS 20B (Groq)",
    provider: "groq",
    qualityTier: "mid",
    supportedTasks: ["chat", "classification", "summarisation", "rag"],
    inputPricePerMillion: 0.17,
    outputPricePerMillion: 0.36,
    supportsCaching: true,
    cacheReadPricePerMillion: 0.09,
    supportsBatch: false,
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    verifiedAt: "2026-12-18",
  },
];

export function getModelById(id: string): ModelPricing | undefined {
  return MODEL_CATALOGUE.find((model) => model.id === id);
}

export function getModelsByProvider(
  provider: ModelPricing["provider"],
): ModelPricing[] {
  return MODEL_CATALOGUE.filter((model) => model.provider === provider);
}
