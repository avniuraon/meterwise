
import { describe, it, expect } from "vitest";

import { optimizeWorkload } from "./pipeline";
import type { Workload } from "../pricing/types";

const workload: Workload = {
  id: "pipeline-test",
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

describe("optimizeWorkload", () => {
  it("returns a valid cost breakdown", () => {
    const result = optimizeWorkload(workload);

    expect(result.baselineCost).toBeGreaterThan(0);
    expect(result.optimizedCost).toBeGreaterThanOrEqual(0);
    expect(result.totalSavings).toBeGreaterThanOrEqual(0);
  });

  it("calculates total savings correctly", () => {
    const result = optimizeWorkload(workload);

    expect(result.totalSavings).toBeCloseTo(
      result.baselineCost - result.optimizedCost,
    );
  });

  it("calculates savings percentage correctly", () => {
    const result = optimizeWorkload(workload);

    expect(result.savingsPercentage).toBeCloseTo(
      (result.totalSavings / result.baselineCost) * 100,
    );
  });

  it("does not produce negative optimization savings", () => {
    const result = optimizeWorkload(workload);

    expect(result.downgradeSavings).toBeGreaterThanOrEqual(0);
    expect(result.routingSavings).toBeGreaterThanOrEqual(0);
    expect(result.cachingSavings).toBeGreaterThanOrEqual(0);
    expect(result.batchSavings).toBeGreaterThanOrEqual(0);
    expect(result.committedCapacitySavings).toBeGreaterThanOrEqual(0);
  });

  it("throws for an unknown model", () => {
    const invalidWorkload: Workload = {
      ...workload,
      modelId: "unknown-model",
    };

    expect(() => optimizeWorkload(invalidWorkload)).toThrow(
      'Model "unknown-model" was not found.',
    );
  });

  it("throws when provider does not match model", () => {
    const invalidWorkload: Workload = {
      ...workload,
      provider: "anthropic",
    };

    expect(() => optimizeWorkload(invalidWorkload)).toThrow(
      "The selected model does not belong to the selected provider.",
    );
  });

  it("ensures optimization savings add up correctly", () => {
    const result = optimizeWorkload(workload);

    const totalLeverSavings =
      result.downgradeSavings +
      result.routingSavings +
      result.cachingSavings +
      result.batchSavings +
      result.committedCapacitySavings;

    expect(result.totalSavings).toBeCloseTo(totalLeverSavings);
  });

  it("never produces an optimized cost above baseline", () => {
    const result = optimizeWorkload(workload);

    expect(result.optimizedCost).toBeLessThanOrEqual(
      result.baselineCost,
    );
  });

  it("produces zero caching savings when repeated prefix is zero", () => {
    const noCachingWorkload: Workload = {
      ...workload,
      repeatedPrefixPercentage: 0,
    };

    const result = optimizeWorkload(noCachingWorkload);

    expect(result.cachingSavings).toBe(0);
  });

  it("produces zero batch savings when no requests are delayable", () => {
    const noBatchWorkload: Workload = {
      ...workload,
      delayablePercentage: 0,
    };

    const result = optimizeWorkload(noBatchWorkload);

    expect(result.batchSavings).toBe(0);
  });

  it("rejects invalid repeated prefix percentages above 100", () => {
    const invalidWorkload: Workload = {
      ...workload,
      repeatedPrefixPercentage: 150,
    };

    expect(() => optimizeWorkload(invalidWorkload)).toThrow(
      "Repeated prefix percentage must be between 0 and 100.",
    );
  });

  it("rejects negative repeated prefix percentages", () => {
    const invalidWorkload: Workload = {
      ...workload,
      repeatedPrefixPercentage: -10,
    };

    expect(() => optimizeWorkload(invalidWorkload)).toThrow();
  });

  it("rejects invalid delayable percentages", () => {
    const invalidWorkload: Workload = {
      ...workload,
      delayablePercentage: -10,
    };

    expect(() => optimizeWorkload(invalidWorkload)).toThrow(
      "Delayable percentage must be between 0 and 100.",
    );
  });

  it("rejects delayable percentages above 100", () => {
    const invalidWorkload: Workload = {
      ...workload,
      delayablePercentage: 120,
    };

    expect(() => optimizeWorkload(invalidWorkload)).toThrow();
  });

  it("applies the 20% committed-capacity discount", () => {
    const result = optimizeWorkload(workload);

    const preCommitmentCost =
      result.optimizedCost + result.committedCapacitySavings;

    expect(result.committedCapacitySavings).toBeCloseTo(
      preCommitmentCost * 0.20,
    );
  });

  it("includes committed-capacity savings in total savings", () => {
    const result = optimizeWorkload(workload);

    expect(result.totalSavings).toBeCloseTo(
      result.downgradeSavings +
        result.routingSavings +
        result.cachingSavings +
        result.batchSavings +
        result.committedCapacitySavings,
    );
  });

  it("does not apply both downgrade and smart routing savings", () => {
    const result = optimizeWorkload(workload);

    expect(
      result.downgradeSavings === 0 ||
      result.routingSavings === 0,
    ).toBe(true);
  });

  it("never produces negative committed-capacity savings", () => {
    const result = optimizeWorkload(workload);

    expect(result.committedCapacitySavings).toBeGreaterThanOrEqual(0);
  });

  it("returns zero savings percentage when baseline cost is zero", () => {
    const zeroCostWorkload: Workload = {
      ...workload,
      requestsPerMonth: 0,
    };

    const result = optimizeWorkload(zeroCostWorkload);

    expect(result.baselineCost).toBe(0);
    expect(result.optimizedCost).toBe(0);
    expect(result.savingsPercentage).toBe(0);
  });
});
