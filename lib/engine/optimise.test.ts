
import { describe, it, expect } from "vitest";

import { findDowngrade } from "./optimize";

import type { Workload } from "../pricing/types";

const baseWorkload: Workload = {
  id: "test-workload",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 100_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixPercentage: 0,
  delayablePercentage: 0,
};

describe("findDowngrade", () => {
  it("finds a cheaper model for a compatible workload", () => {
    const result = findDowngrade(baseWorkload);

    expect(result).not.toBeNull();
    expect(result!.monthlySavings).toBeGreaterThan(0);
    expect(result!.recommendedModel.provider).toBe("openai");
  });

  it("does not downgrade when frontier quality is required", () => {
    const workload: Workload = {
      ...baseWorkload,
      qualityRequirement: "frontier_required",
    };

    const result = findDowngrade(workload);

    expect(result).toBeNull();
  });

  it("does not recommend a more expensive model", () => {
    const result = findDowngrade(baseWorkload);

    if (result) {
      expect(result.optimizedMonthlyCost)
        .toBeLessThan(result.currentMonthlyCost);
    }
  });

  it("throws when the model does not exist", () => {
    const workload: Workload = {
      ...baseWorkload,
      modelId: "unknown-model",
    };

    expect(() => findDowngrade(workload)).toThrow();
  });

  it("throws when the provider does not match the model", () => {
    const workload: Workload = {
      ...baseWorkload,
      provider: "anthropic",
    };

    expect(() => findDowngrade(workload)).toThrow();
  });
});
