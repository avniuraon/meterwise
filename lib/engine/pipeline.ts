
import type {
  Workload,
  CostBreakdown,
  ModelPricing,
} from "../pricing/types";

import { getModelById } from "../pricing/catalogue";

import {
  findDowngrade,
  findSmartRoute,
  calculateCachingSavings,
} from "./optimize";

const COMMITTED_CAPACITY_DISCOUNT = 0.20;

function validatePercentage(
  value: number,
  field: string,
): void {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    throw new Error(`${field} must be between 0 and 100.`);
  }
}

function getTokenCosts(
  workload: Workload,
  model: ModelPricing,
) {
  const inputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const outputTokens =
    workload.requestsPerMonth * workload.avgOutputTokens;

  return {
    inputCost:
      (inputTokens / 1_000_000) *
      model.inputPricePerMillion,

    outputCost:
      (outputTokens / 1_000_000) *
      model.outputPricePerMillion,
  };
}

export function optimizeWorkload(
  workload: Workload,
): CostBreakdown {
  validatePercentage(
    workload.repeatedPrefixPercentage,
    "Repeated prefix percentage",
  );

  validatePercentage(
    workload.delayablePercentage,
    "Delayable percentage",
  );

  if (
    !Number.isFinite(workload.requestsPerMonth) ||
    workload.requestsPerMonth < 0
  ) {
    throw new Error(
      "Requests per month must be a non-negative number.",
    );
  }

  if (
    !Number.isFinite(workload.avgInputTokens) ||
    workload.avgInputTokens < 0 ||
    !Number.isFinite(workload.avgOutputTokens) ||
    workload.avgOutputTokens < 0
  ) {
    throw new Error(
      "Average input and output tokens must be non-negative numbers.",
    );
  }

  const originalModel = getModelById(workload.modelId);

  if (!originalModel) {
    throw new Error(
      `Model "${workload.modelId}" was not found.`,
    );
  }

  if (originalModel.provider !== workload.provider) {
    throw new Error(
      "The selected model does not belong to the selected provider.",
    );
  }

  const originalCosts = getTokenCosts(
    workload,
    originalModel,
  );

  const baselineCost =
    originalCosts.inputCost + originalCosts.outputCost;

  /* ---------------------------------------------------------------------- */
  /* Stage 1: Choose either downgrade OR smart routing.                     */
  /* ---------------------------------------------------------------------- */

  const downgrade = findDowngrade(workload);
  const routing = findSmartRoute(workload);

  let selectedModel = originalModel;
  let retainedShare = 1;

  let downgradeSavings = 0;
  let routingSavings = 0;
  let routedCost = 0;

  if (
    downgrade &&
    (!routing ||
      downgrade.monthlySavings >= routing.monthlySavings)
  ) {
    selectedModel = downgrade.recommendedModel;

    downgradeSavings = downgrade.monthlySavings;
  } else if (routing) {
    retainedShare = 1 - routing.routedPercentage / 100;

    routingSavings = routing.monthlySavings;

    const routedWorkload: Workload = {
      ...workload,
      requestsPerMonth: routing.routedRequestsPerMonth,
      modelId: routing.recommendedModel.id,
      provider: routing.recommendedModel.provider,
    };

    routedCost = getTokenCosts(
      routedWorkload,
      routing.recommendedModel,
    ).inputCost +
      getTokenCosts(
        routedWorkload,
        routing.recommendedModel,
      ).outputCost;
  }

  /* ---------------------------------------------------------------------- */
  /* Stage 2: Calculate retained traffic costs.                             */
  /* ---------------------------------------------------------------------- */

  const retainedWorkload: Workload = {
    ...workload,
    requestsPerMonth:
      workload.requestsPerMonth * retainedShare,
    modelId: selectedModel.id,
    provider: selectedModel.provider,
  };

  const retainedCosts = getTokenCosts(
    retainedWorkload,
    selectedModel,
  );

  let remainingInputCost = retainedCosts.inputCost;
  let remainingOutputCost = retainedCosts.outputCost;

  /* ---------------------------------------------------------------------- */
  /* Stage 3: Apply caching to retained traffic.                            */
  /* ---------------------------------------------------------------------- */

  let cachingSavings = 0;

  const caching = calculateCachingSavings(
    retainedWorkload,
    selectedModel,
  );

  if (caching) {
    cachingSavings = Math.min(
      remainingInputCost,
      caching.monthlySavings,
    );

    remainingInputCost -= cachingSavings;
  }

  /* ---------------------------------------------------------------------- */
  /* Stage 4: Apply batch pricing to retained traffic.                      */
  /* ---------------------------------------------------------------------- */

  let batchSavings = 0;

  if (
    selectedModel.supportsBatch &&
    selectedModel.batchInputMultiplier !== undefined &&
    selectedModel.batchOutputMultiplier !== undefined
  ) {
    const inputMultiplier =
      selectedModel.batchInputMultiplier;

    const outputMultiplier =
      selectedModel.batchOutputMultiplier;

    if (
      !Number.isFinite(inputMultiplier) ||
      inputMultiplier < 0 ||
      inputMultiplier > 1 ||
      !Number.isFinite(outputMultiplier) ||
      outputMultiplier < 0 ||
      outputMultiplier > 1
    ) {
      throw new Error(
        "Batch pricing multipliers must be between 0 and 1.",
      );
    }

    const batchShare =
      workload.delayablePercentage / 100;

    const inputSavings =
      remainingInputCost *
      batchShare *
      (1 - inputMultiplier);

    const outputSavings =
      remainingOutputCost *
      batchShare *
      (1 - outputMultiplier);

    batchSavings = inputSavings + outputSavings;

    remainingInputCost -= inputSavings;
    remainingOutputCost -= outputSavings;
  }

  /* ---------------------------------------------------------------------- */
  /* Stage 5: Apply modeled committed-capacity discount.                    */
  /* ---------------------------------------------------------------------- */

  const preCommitmentCost =
    remainingInputCost +
    remainingOutputCost +
    routedCost;

  const committedCapacitySavings =
    preCommitmentCost * COMMITTED_CAPACITY_DISCOUNT;

  const optimizedCost = Math.max(
    0,
    preCommitmentCost - committedCapacitySavings,
  );

  /* ---------------------------------------------------------------------- */
  /* Final breakdown                                                        */
  /* ---------------------------------------------------------------------- */

  const totalSavings = Math.max(
    0,
    baselineCost - optimizedCost,
  );

  const savingsPercentage =
    baselineCost > 0
      ? (totalSavings / baselineCost) * 100
      : 0;

  return {
    baselineCost,
    downgradeSavings,
    cachingSavings,
    batchSavings,
    routingSavings,
    committedCapacitySavings,
    optimizedCost,
    totalSavings,
    savingsPercentage,
  };
}
