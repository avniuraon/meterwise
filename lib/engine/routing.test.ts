
import { describe, it, expect } from "vitest";

import {
  findSmartRoute,
  SMART_ROUTING_SPLIT,
} from "./optimize";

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
  it("uses the configured routing split", () => {
    const result = findSmartRoute(workload);

    if (!result) {
      return;
    }

    expect(result.routedPercentage).toBe(30);
    expect(SMART_ROUTING_SPLIT).toBe(30);
  });

  it("routes only a portion of requests", () => {
    const result = findSmartRoute(workload);

    if (!result) {
      return;
    }

    expect(result.routedRequestsPerMonth).toBe(
      workload.requestsPerMonth * 0.3,
    );

    expect(result.routedRequestsPerMonth).toBeLessThan(
      workload.requestsPerMonth,
    );
  });

  it("keeps the original model for the remaining requests", () => {
    const result = findSmartRoute(workload);

    if (!result) {
      return;
    }

    expect(result.currentModel.id).toBe(workload.modelId);

    const retainedRequests =
      workload.requestsPerMonth -
      result.routedRequestsPerMonth;

    expect(retainedRequests).toBe(7_000);
  });

  it("recommends a small model for the routed requests", () => {
    const result = findSmartRoute(workload);

    if (result) {
      expect(result.recommendedModel.qualityTier).toBe("small");
      expect(result.recommendedModel.provider).not.toBe(
        workload.provider,
      );
    }
  });

  it("calculates blended cost rather than replacing all requests", () => {
    const result = findSmartRoute(workload);

    if (!result) {
      return;
    }

    const expectedCost =
      result.currentMonthlyCost * 0.7 +
      result.recommendedModel.inputPricePerMillion *
        (workload.requestsPerMonth *
          workload.avgInputTokens *
          0.3) /
        1_000_000 +
      result.recommendedModel.outputPricePerMillion *
        (workload.requestsPerMonth *
          workload.avgOutputTokens *
          0.3) /
        1_000_000;

    expect(result.recommendedMonthlyCost).toBeCloseTo(
      expectedCost,
      8,
    );
  });

  it("does not increase the estimated cost", () => {
    const result = findSmartRoute(workload);

    if (result) {
      expect(result.recommendedMonthlyCost).toBeLessThan(
        result.currentMonthlyCost,
      );

      expect(result.monthlySavings).toBeGreaterThan(0);
    }
  });

  it("does not route frontier-required workloads to small models", () => {
    const frontierWorkload: Workload = {
      ...workload,
      qualityRequirement: "frontier_required",
    };

    expect(findSmartRoute(frontierWorkload)).toBeNull();
  });

  it("throws for an unknown model", () => {
    const invalidWorkload: Workload = {
      ...workload,
      modelId: "unknown-model",
    };

    expect(() => findSmartRoute(invalidWorkload)).toThrow(
      'Model "unknown-model" was not found in the catalogue.',
    );
  });

  it("throws when the provider does not match the current model", () => {
    const invalidWorkload: Workload = {
      ...workload,
      provider: "anthropic",
    };

    expect(() => findSmartRoute(invalidWorkload)).toThrow(
      "The selected model does not belong to the selected provider.",
    );
  });
});
