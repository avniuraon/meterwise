
import { describe, it, expect } from "vitest";

import {
  aggregateWorkloads,
} from "./aggregate";

import { optimizeWorkload } from "./pipeline";
import type { Workload } from "../pricing/types";

const workload1: Workload = {
  id: "support",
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

const workload2: Workload = {
  ...workload1,
  id: "classification",
  requestsPerMonth: 20_000,
  avgInputTokens: 500,
  avgOutputTokens: 200,
  taskType: "classification",
};

describe("aggregateWorkloads", () => {
  it("aggregates multiple workloads", () => {
    const result = aggregateWorkloads([
      workload1,
      workload2,
    ]);

    expect(result.workloadCount).toBe(2);
    expect(result.baselineCost).toBeGreaterThan(0);
    expect(result.optimizedCost).toBeGreaterThan(0);
  });

  it("calculates combined monthly savings", () => {
    const result = aggregateWorkloads([
      workload1,
      workload2,
    ]);

    expect(result.monthlySavings).toBeCloseTo(
      result.baselineCost - result.optimizedCost,
    );
  });

  it("calculates annual savings correctly", () => {
    const result = aggregateWorkloads([
      workload1,
      workload2,
    ]);

    expect(result.annualSavings).toBeCloseTo(
      result.monthlySavings * 12,
    );
  });

  it("calculates overall savings percentage", () => {
    const result = aggregateWorkloads([
      workload1,
      workload2,
    ]);

    expect(result.savingsPercentage).toBeCloseTo(
      (result.monthlySavings / result.baselineCost) * 100,
    );
  });

  it("preserves individual workload breakdowns", () => {
    const result = aggregateWorkloads([
      workload1,
      workload2,
    ]);

    expect(result.workloadBreakdowns).toHaveLength(2);
    expect(result.workloadBreakdowns[0].workloadId).toBe("support");
    expect(result.workloadBreakdowns[1].workloadId).toBe("classification");
  });

  it("matches the sum of individual workload costs", () => {
    const result = aggregateWorkloads([
      workload1,
      workload2,
    ]);

    const individual1 = optimizeWorkload(workload1);
    const individual2 = optimizeWorkload(workload2);

    expect(result.baselineCost).toBeCloseTo(
      individual1.baselineCost + individual2.baselineCost,
    );

    expect(result.optimizedCost).toBeCloseTo(
      individual1.optimizedCost + individual2.optimizedCost,
    );
  });

  it("throws when no workloads are provided", () => {
    expect(() => aggregateWorkloads([])).toThrow(
      "At least one workload is required.",
    );
  });
});
