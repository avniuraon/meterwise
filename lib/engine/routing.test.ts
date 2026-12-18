
import { describe, it, expect } from "vitest";

import { findSmartRoute } from "./optimize";
import type { Workload } from "../pricing/types";

const workload: Workload = {
  id: "routing-test",
  provider: "openai",
  modelId: "gpt-6.3-astra",

  requestsPerMonth: 10_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 500,

  taskType: "chat",
  qualityRequirement: "good_enough",

  repeatedPrefixPercentage: 40,
  delayablePercentage: 30,
};

describe("findSmartRoute", () => {
  it("returns a recommendation or null", () => {
    const result = findSmartRoute(workload);

    if (result) {
      expect(result.recommendedModel.provider).not.toBe(
        workload.provider,
      );

      expect(result.recommendedMonthlyCost).toBeLessThan(
        result.currentMonthlyCost,
      );
    } else {
      expect(result).toBeNull();
    }
  });

  it("does not recommend the current provider", () => {
    const result = findSmartRoute(workload);

    if (result) {
      expect(result.recommendedModel.provider).not.toBe("openai");
    }
  });

  it("respects the task requirement", () => {
    const result = findSmartRoute(workload);

    if (result) {
      expect(
        result.recommendedModel.supportedTasks,
      ).toContain(workload.taskType);
    }
  });

  it("respects frontier quality requirements", () => {
    const frontierWorkload = {
      ...workload,
      qualityRequirement: "frontier_required" as const,
    };

    const result = findSmartRoute(frontierWorkload);

    if (result) {
      expect(result.recommendedModel.qualityTier).toBe("frontier");
    }
  });

  it("throws for an unknown model", () => {
    const invalidWorkload = {
      ...workload,
      modelId: "unknown-model",
    };

    expect(() => findSmartRoute(invalidWorkload)).toThrow();
  });

  it("throws when provider does not match the current model", () => {
    const invalidWorkload = {
      ...workload,
      provider: "anthropic" as const,
    };

    expect(() => findSmartRoute(invalidWorkload)).toThrow(
      "The selected model does not belong to the selected provider.",
    );
  });
});
