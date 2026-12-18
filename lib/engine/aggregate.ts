
import type { Workload, CostBreakdown } from "../pricing/types";
import { optimizeWorkload } from "./pipeline";

export interface AggregateCostBreakdown {
  workloadCount: number;
  baselineCost: number;
  optimizedCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercentage: number;

  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  committedCapacitySavings: number;

  workloadBreakdowns: {
    workloadId: string;
    breakdown: CostBreakdown;
  }[];
}

export function aggregateWorkloads(
  workloads: Workload[],
): AggregateCostBreakdown {
  if (workloads.length === 0) {
    throw new Error("At least one workload is required.");
  }

  const workloadBreakdowns = workloads.map((workload) => ({
    workloadId: workload.id,
    breakdown: optimizeWorkload(workload),
  }));

  const totals = workloadBreakdowns.reduce(
    (acc, item) => {
      const result = item.breakdown;

      acc.baselineCost += result.baselineCost;
      acc.optimizedCost += result.optimizedCost;

      acc.downgradeSavings += result.downgradeSavings;
      acc.cachingSavings += result.cachingSavings;
      acc.batchSavings += result.batchSavings;
      acc.routingSavings += result.routingSavings;
      acc.committedCapacitySavings +=
        result.committedCapacitySavings;

      return acc;
    },
    {
      baselineCost: 0,
      optimizedCost: 0,
      downgradeSavings: 0,
      cachingSavings: 0,
      batchSavings: 0,
      routingSavings: 0,
      committedCapacitySavings: 0,
    },
  );

  const monthlySavings =
    totals.baselineCost - totals.optimizedCost;

  return {
    workloadCount: workloads.length,

    ...totals,

    monthlySavings,
    annualSavings: monthlySavings * 12,

    savingsPercentage:
      totals.baselineCost > 0
        ? (monthlySavings / totals.baselineCost) * 100
        : 0,

    workloadBreakdowns,
  };
}
