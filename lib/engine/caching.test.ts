
import { describe, it, expect } from "vitest";

import {
  calculateCachingSavings,
} from "./optimize";

import type {
  ModelPricing,
  Workload,
} from "../pricing/types";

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
  supportsBatch: false,
  sourceUrl: "https://example.com/pricing",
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
  delayablePercentage: 0,
};

describe("calculateCachingSavings", () => {
  it("calculates caching savings correctly, including cache write cost", () => {
    const result = calculateCachingSavings(workload, model);

    expect(result).not.toBeNull();

    expect(result?.originalInputCost).toBe(100);

    expect(result?.cacheWriteCost).toBeCloseTo(0.004, 6);

    expect(result?.cacheReadCost).toBeCloseTo(3.9996, 6);

    expect(result?.cachedInputCost).toBeCloseTo(64.0036, 4);

    expect(result?.monthlySavings).toBeCloseTo(35.9964, 4);

    expect(result?.savingsPercentage).toBeCloseTo(35.9964, 4);
  });

  it("returns null when the model does not support caching", () => {
    const nonCachingModel: ModelPricing = {
      ...model,
      supportsCaching: false,
    };

    const result = calculateCachingSavings(
      workload,
      nonCachingModel,
    );

    expect(result).toBeNull();
  });

  it("returns null when the model has no cache read price", () => {
    const modelWithoutCachePrice: ModelPricing = {
      ...model,
      cacheReadPricePerMillion: undefined,
    };

    const result = calculateCachingSavings(
      workload,
      modelWithoutCachePrice,
    );

    expect(result).toBeNull();
  });

  it("returns zero savings when repeated prefix is zero", () => {
    const workloadWithoutRepeatedPrefix: Workload = {
      ...workload,
      repeatedPrefixPercentage: 0,
    };

    const result = calculateCachingSavings(
      workloadWithoutRepeatedPrefix,
      model,
    );

    expect(result).not.toBeNull();

    expect(result?.originalInputCost).toBe(100);

    expect(result?.cacheWriteCost).toBe(0);

    expect(result?.cacheReadCost).toBe(0);

    expect(result?.cachedInputCost).toBe(100);

    expect(result?.monthlySavings).toBe(0);

    expect(result?.savingsPercentage).toBe(0);
  });

  it("throws an error when repeated prefix percentage exceeds 100", () => {
    const invalidWorkload: Workload = {
      ...workload,
      repeatedPrefixPercentage: 110,
    };

    expect(() =>
      calculateCachingSavings(invalidWorkload, model),
    ).toThrow(
      "Repeated prefix percentage must be between 0 and 100.",
    );
  });
});
