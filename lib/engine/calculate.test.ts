
import { describe, it, expect } from "vitest";
import { calculateWorkloadCost } from "./calculate";
import type { ModelPricing, Workload } from "../pricing/types";

const model: ModelPricing = {
  id: "test-model",
  name: "Test Model",
  provider: "openai",
  qualityTier: "mid",
  supportedTasks: ["chat"],
  inputPricePerMillion: 2,
  outputPricePerMillion: 10,
  supportsCaching: false,
  supportsBatch: false,
  sourceUrl: "https://example.com",
  verifiedAt: "2026-12-18",
};

const workload: Workload = {
  id: "workload-1",
  provider: "openai",
  modelId: "test-model",
  requestsPerMonth: 40000,
  avgInputTokens: 2000,
  avgOutputTokens: 500,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixPercentage: 40,
  delayablePercentage: 20,
};

describe("Baseline cost calculator", () => {
  it("calculates input cost correctly", () => {
    const result = calculateWorkloadCost(workload, model);
    expect(result.inputCost).toBeCloseTo(160);
  });

  it("calculates output cost correctly", () => {
    const result = calculateWorkloadCost(workload, model);
    expect(result.outputCost).toBeCloseTo(200);
  });

  it("calculates total cost correctly", () => {
    const result = calculateWorkloadCost(workload, model);
    expect(result.totalCost).toBeCloseTo(360);
  });

  it("rejects mismatched providers", () => {
    expect(() =>
      calculateWorkloadCost(
        { ...workload, provider: "google" },
        model
      )
    ).toThrow();
  });

  it("rejects invalid token counts", () => {
    expect(() =>
      calculateWorkloadCost(
        { ...workload, avgInputTokens: -100 },
        model
      )
    ).toThrow();
  });

  it("rejects invalid percentages", () => {
    expect(() =>
      calculateWorkloadCost(
        { ...workload, repeatedPrefixPercentage: 120 },
        model
      )
    ).toThrow();
  });
});
