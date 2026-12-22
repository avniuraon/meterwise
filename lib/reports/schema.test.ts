import { describe, it, expect } from "vitest";
import {
  ReportSchema,
  CreateReportRequestSchema,
} from "./schema";

const validReport = {
  version: 1 as const,
  currency: "USD" as const,
  generatedAt: "2026-12-22T10:00:00.000Z",
  totals: {
    workloadCount: 1,
    baselineCost: 100,
    optimizedCost: 60,
    monthlySavings: 40,
    annualSavings: 480,
    savingsPercentage: 40,
  },
  levers: {
    downgrade: 20,
    caching: 10,
    batch: 5,
    routing: 0,
    committedCapacity: 5,
  },
  workloads: [
    {
      id: "workload-1",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 1000,
      avgInputTokens: 1000,
      avgOutputTokens: 500,
      taskType: "chat",
      currentCost: 100,
      optimizedCost: 60,
      savings: 40,
      recommendation: "Consider a lower-cost model.",
      reason: "The workload can use a cheaper model.",
    },
  ],
};

describe("ReportSchema", () => {
  it("accepts a valid public report", () => {
    expect(ReportSchema.safeParse(validReport).success).toBe(true);
  });

  it("rejects an unsupported report version", () => {
    const invalidReport = {
      ...validReport,
      version: 2,
    };

    expect(ReportSchema.safeParse(invalidReport).success).toBe(false);
  });

  it("rejects negative cost values", () => {
    const invalidReport = {
      ...validReport,
      totals: {
        ...validReport.totals,
        baselineCost: -100,
      },
    };

    expect(ReportSchema.safeParse(invalidReport).success).toBe(false);
  });

  it("rejects percentages above 100", () => {
    const invalidReport = {
      ...validReport,
      totals: {
        ...validReport.totals,
        savingsPercentage: 120,
      },
    };

    expect(ReportSchema.safeParse(invalidReport).success).toBe(false);
  });

  it("rejects more than 100 workloads", () => {
    const invalidReport = {
      ...validReport,
      workloads: Array.from(
        { length: 101 },
        (_, index) => ({
          ...validReport.workloads[0],
          id: `workload-${index}`,
        })
      ),
    };

    expect(ReportSchema.safeParse(invalidReport).success).toBe(false);
  });
});

describe("CreateReportRequestSchema", () => {
  it("accepts a valid report creation request", () => {
    expect(
      CreateReportRequestSchema.safeParse({
        report: validReport,
      }).success
    ).toBe(true);
  });

  it("rejects a request without report data", () => {
    expect(
      CreateReportRequestSchema.safeParse({}).success
    ).toBe(false);
  });
});