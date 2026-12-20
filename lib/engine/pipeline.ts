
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

function validateBatchMultiplier(
  value: number,
  field: string,
): void {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    throw new Error(`${field} must be between 0 and 1.`);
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

  // Baseline cost.
  const originalCosts = getTokenCosts(
    workload,
    originalModel,
  );

  const baselineCost =
    originalCosts.inputCost + originalCosts.outputCost;

  // Stage 1: Choose either model downgrade OR smart routing.
  const downgrade = findDowngrade(workload);
  const smartRoute = findSmartRoute(workload);

  let currentModel = originalModel;
  let downgradeSavings = 0;
  let routingSavings = 0;

  const downgradeCost =
    downgrade?.optimizedMonthlyCost ?? baselineCost;

  const routingCost =
    smartRoute?.recommendedMonthlyCost ?? baselineCost;

  if (
    downgradeCost < baselineCost &&
    downgradeCost <= routingCost
  ) {
    currentModel = downgrade!.recommendedModel;

    downgradeSavings =
      baselineCost - downgradeCost;
  } else if (routingCost < baselineCost) {
    currentModel = smartRoute!.recommendedModel;

    routingSavings =
      baselineCost - routingCost;
  }

  // Recalculate costs using the selected model.
  const selectedCosts = getTokenCosts(
    workload,
    currentModel,
  );

  let remainingInputCost = selectedCosts.inputCost;
  let remainingOutputCost = selectedCosts.outputCost;

  // Stage 2: Prompt caching.
  // Uses the detailed calculation from optimize.ts:
  // first request writes the prefix; later requests read it.
  let cachingSavings = 0;

  const cachingRecommendation =
    calculateCachingSavings(workload, currentModel);

  if (cachingRecommendation) {
    cachingSavings = Math.min(
      remainingInputCost,
      Math.max(0, cachingRecommendation.monthlySavings),
    );

    remainingInputCost -= cachingSavings;
  }

  // Stage 3: Batch processing.
  // Applied only to the delayable share of remaining costs.
  let batchSavings = 0;

  if (
    currentModel.supportsBatch &&
    currentModel.batchInputMultiplier !== undefined &&
    currentModel.batchOutputMultiplier !== undefined
  ) {
    validateBatchMultiplier(
      currentModel.batchInputMultiplier,
      "Batch input multiplier",
    );

    validateBatchMultiplier(
      currentModel.batchOutputMultiplier,
      "Batch output multiplier",
    );

    const batchShare =
      workload.delayablePercentage / 100;

    const inputSavings =
      remainingInputCost *
      batchShare *
      (1 - currentModel.batchInputMultiplier);

    const outputSavings =
      remainingOutputCost *
      batchShare *
      (1 - currentModel.batchOutputMultiplier);

    batchSavings = inputSavings + outputSavings;

    remainingInputCost -= inputSavings;
    remainingOutputCost -= outputSavings;
  }

  // Stage 4: Meterline committed-capacity discount.
  //
  // This is a modeled potential discount. Actual application
  // depends on qualifying for the relevant commitment.
  const preCommitmentCost =
    remainingInputCost + remainingOutputCost;

  const committedCapacitySavings =
    preCommitmentCost * COMMITTED_CAPACITY_DISCOUNT;

  const optimizedCost =
    preCommitmentCost - committedCapacitySavings;

  const totalSavings =
    baselineCost - optimizedCost;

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
