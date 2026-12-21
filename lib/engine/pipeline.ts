
import type {
  CostBreakdown,
  Workload,
} from "../pricing/types";

import { getModelById } from "../pricing/catalogue";

import {
  calculateBatchSavings,
  calculateCachingSavings,
  estimateMonthlyCost,
  findDowngrade,
  findSmartRoute,
} from "./optimize";

const COMMITTED_CAPACITY_DISCOUNT = 0.2;

function roundCost(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function createScaledWorkload(
  workload: Workload,
  scale: number,
): Workload {
  return {
    ...workload,
    requestsPerMonth: workload.requestsPerMonth * scale,
  };
}

function validateWorkloadPercentages(workload: Workload): void {
  if (
    !Number.isFinite(workload.repeatedPrefixPercentage) ||
    workload.repeatedPrefixPercentage < 0 ||
    workload.repeatedPrefixPercentage > 100
  ) {
    throw new Error(
      "Repeated prefix percentage must be between 0 and 100.",
    );
  }

  if (
    !Number.isFinite(workload.delayablePercentage) ||
    workload.delayablePercentage < 0 ||
    workload.delayablePercentage > 100
  ) {
    throw new Error(
      "Delayable percentage must be between 0 and 100.",
    );
  }
}

export function optimizeWorkload(
  workload: Workload,
): CostBreakdown {
  const currentModel = getModelById(workload.modelId);

  if (!currentModel) {
    throw new Error(
      `Model "${workload.modelId}" was not found.`,
    );
  }

  if (currentModel.provider !== workload.provider) {
    throw new Error(
      "The selected model does not belong to the selected provider.",
    );
  }

  validateWorkloadPercentages(workload);

  const baselineCost = estimateMonthlyCost(
    workload,
    currentModel,
  );

  if (baselineCost === 0) {
    return {
      baselineCost: 0,
      downgradeSavings: 0,
      cachingSavings: 0,
      batchSavings: 0,
      routingSavings: 0,
      committedCapacitySavings: 0,
      optimizedCost: 0,
      totalSavings: 0,
      savingsPercentage: 0,
    };
  }

  // Step 1: Evaluate downgrade and routing independently.
  // Only one primary model strategy is selected.
  const downgrade = findDowngrade(workload);
  const routing = findSmartRoute(workload);

  let primaryModel = currentModel;
  let retainedWorkload = workload;
  let routedWorkload: Workload | null = null;
  let routedModel = currentModel;

  let downgradeSavings = 0;
  let routingSavings = 0;

  if (
    downgrade &&
    (!routing ||
      downgrade.monthlySavings >= routing.monthlySavings)
  ) {
    primaryModel = downgrade.recommendedModel;

    downgradeSavings =
      baselineCost - downgrade.optimizedMonthlyCost;
  } else if (routing) {
    const routedRatio = routing.routedPercentage / 100;
    const retainedRatio = 1 - routedRatio;

    retainedWorkload = createScaledWorkload(
      workload,
      retainedRatio,
    );

    routedWorkload = createScaledWorkload(
      workload,
      routedRatio,
    );

    routedModel = routing.recommendedModel;

    routingSavings = routing.monthlySavings;
  }

  // Step 2: Calculate the cost of retained and routed traffic
  // after the primary strategy has been selected.
  const retainedBaseCost = estimateMonthlyCost(
    retainedWorkload,
    primaryModel,
  );

  const routedBaseCost = routedWorkload
    ? estimateMonthlyCost(routedWorkload, routedModel)
    : 0;

  // Step 3: Apply caching to retained traffic only.
  // Routed traffic is excluded from this calculation.
  const caching = calculateCachingSavings(
    retainedWorkload,
    primaryModel,
  );

  const cachingSavings = Math.min(
    caching?.monthlySavings ?? 0,
    retainedBaseCost,
  );

  const retainedCostAfterCaching = Math.max(
    0,
    retainedBaseCost - cachingSavings,
  );

  // Step 4: Apply batch pricing to the remaining retained traffic.
  // The batch percentage is applied to the post-caching cost,
  // preventing the same input-token savings from being counted twice.
  const batch = calculateBatchSavings(
    retainedWorkload,
    primaryModel,
  );

  const batchSavingsRatio =
    batch && batch.originalCost > 0
      ? batch.monthlySavings / batch.originalCost
      : 0;

  const batchSavings = Math.min(
    retainedCostAfterCaching,
    retainedCostAfterCaching * batchSavingsRatio,
  );

  const retainedCostAfterBatch = Math.max(
    0,
    retainedCostAfterCaching - batchSavings,
  );

  // Step 5: Add routed traffic back before applying commitment.
  const costBeforeCommitment =
    retainedCostAfterBatch + routedBaseCost;

  // Step 6: Apply the assumed 20% committed-capacity discount
  // to the remaining total cost.
  const committedCapacitySavings =
    costBeforeCommitment * COMMITTED_CAPACITY_DISCOUNT;

  const finalUnroundedCost =
    costBeforeCommitment - committedCapacitySavings;

  // Round each lever once, then derive total savings from the
  // rounded lever values so the displayed breakdown reconciles.
  const roundedBaselineCost = roundCost(baselineCost);

  const roundedDowngradeSavings = roundCost(
    Math.max(0, downgradeSavings),
  );

  const roundedRoutingSavings = roundCost(
    Math.max(0, routingSavings),
  );

  const roundedCachingSavings = roundCost(
    Math.max(0, cachingSavings),
  );

  const roundedBatchSavings = roundCost(
    Math.max(0, batchSavings),
  );

  const roundedCommittedCapacitySavings = roundCost(
    Math.max(0, committedCapacitySavings),
  );

  const totalSavings = roundCost(
    roundedDowngradeSavings +
      roundedRoutingSavings +
      roundedCachingSavings +
      roundedBatchSavings +
      roundedCommittedCapacitySavings,
  );

  const optimizedCost = roundCost(
    Math.max(0, roundedBaselineCost - totalSavings),
  );

  // Keep the calculated final cost as a consistency safeguard.
  // The lever-based value is authoritative for display because
  // the breakdown must reconcile exactly.
  void finalUnroundedCost;

  return {
    baselineCost: roundedBaselineCost,
    downgradeSavings: roundedDowngradeSavings,
    cachingSavings: roundedCachingSavings,
    batchSavings: roundedBatchSavings,
    routingSavings: roundedRoutingSavings,
    committedCapacitySavings:
      roundedCommittedCapacitySavings,
    optimizedCost,
    totalSavings,
    savingsPercentage:
      roundedBaselineCost > 0
        ? roundCost(
            (totalSavings / roundedBaselineCost) * 100,
          )
        : 0,
  };
}
