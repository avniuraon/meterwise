
import { describe, it, expect } from "vitest";

import { calculateBatchSavings } from "./optimize";
import type { ModelPricing, Workload } from "../pricing/types";

const model: ModelPricing = {
  id: "test-model",
  name: "Test Model",
  provider: "openai",
  qualityTier: "mid",
  supportedTasks: ["chat"],

  inputPricePerMillion: 10,
  outputPricePerMillion: 20,

  supportsCaching: true,
  cacheReadPricePerMillion: 1,

  supportsBatch: true,
  batchInputMultiplier: 0.5,
  batchOutputMultiplier: 0.5,

  sourceUrl: "https://example.com",
  verifiedAt: "2026-12-18",
};

const workload: Workload = {
  id: "test-workload",
  provider: "openai",
  modelId: "test-model",

  requestsPerMonth: 10_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 500,

  taskType: "chat",
  qualityRequirement: "good_enough",

  repeatedPrefixPercentage: 40,
  delayablePercentage: 30,
};

describe("calculateBatchSavings", () => {
  it("calculates batch savings correctly", () => {
    const result = calculateBatchSavings(workload, model);

    expect(result).not.toBeNull();
    expect(result?.originalCost).toBe(200);
    expect(result?.batchCost).toBe(170);
    expect(result?.monthlySavings).toBe(30);
    expect(result?.savingsPercentage).toBe(15);
  });

  it("returns null when batch is unsupported", () => {
    const noBatchModel = {
      ...model,
      supportsBatch: false,
    };

    expect(
      calculateBatchSavings(workload, noBatchModel),
    ).toBeNull();
  });

  it("returns null when batch pricing is missing", () => {
    const noBatchPricing = {
      ...model,
      batchInputMultiplier: undefined,
    };

    expect(
      calculateBatchSavings(workload, noBatchPricing),
    ).toBeNull();
  });

  it("returns zero savings when no requests are delayable", () => {
    const immediateWorkload = {
      ...workload,
      delayablePercentage: 0,
    };

    const result = calculateBatchSavings(
      immediateWorkload,
      model,
    );

    expect(result?.monthlySavings).toBe(0);
  });

  it("throws when delayable percentage exceeds 100", () => {
    const invalidWorkload = {
      ...workload,
      delayablePercentage: 120,
    };

    expect(() =>
      calculateBatchSavings(invalidWorkload, model),
    ).toThrow(
      "Delayable percentage must be between 0 and 100.",
    );
  });
});
