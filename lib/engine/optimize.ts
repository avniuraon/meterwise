
import type {
  ModelPricing,
  QualityRequirement,
  QualityTier,
  Workload,
} from "../pricing/types";

import { MODEL_CATALOGUE, getModelById } from "../pricing/catalogue";

export const SMART_ROUTING_SPLIT = 30;

export interface DowngradeRecommendation {
  model: ModelPricing;
  recommendedModel: ModelPricing;
  originalCost: number;
  currentMonthlyCost: number;
  optimizedCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

export interface CachingRecommendation {
  originalInputCost: number;
  cacheWriteCost: number;
  cacheReadCost: number;
  cachedInputCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

export interface BatchRecommendation {
  originalCost: number;
  batchCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

export interface SmartRoutingRecommendation {
  model: ModelPricing;
  recommendedModel: ModelPricing;
  currentModel: ModelPricing;
  originalCost: number;
  currentMonthlyCost: number;
  optimizedCost: number;
  recommendedMonthlyCost: number;
  monthlySavings: number;
  savingsPercentage: number;
  routedPercentage: number;
  routedRequestsPerMonth: number;
}

function validatePercentage(
  value: number,
  field: string,
): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(`${field} must be between 0 and 100.`);
  }
}

export function estimateMonthlyCost(
  workload: Workload,
  model: ModelPricing,
): number {
  const inputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const outputTokens =
    workload.requestsPerMonth * workload.avgOutputTokens;

  const inputCost =
    (inputTokens / 1_000_000) *
    model.inputPricePerMillion;

  const outputCost =
    (outputTokens / 1_000_000) *
    model.outputPricePerMillion;

  return inputCost + outputCost;
}

export function isQualityAcceptable(
  modelTier: QualityTier,
  requirement: QualityRequirement,
): boolean {
  if (requirement === "frontier_required") {
    return modelTier === "frontier";
  }

  if (requirement === "good_enough") {
    return (
      modelTier === "frontier" ||
      modelTier === "mid"
    );
  }

  return true;
}

function getValidatedCurrentModel(
  workload: Workload,
): ModelPricing {
  const currentModel = getModelById(workload.modelId);

  if (!currentModel) {
    throw new Error(
      `Model "${workload.modelId}" was not found in the catalogue.`,
    );
  }

  if (currentModel.provider !== workload.provider) {
    throw new Error(
      "The selected model does not belong to the selected provider.",
    );
  }

  return currentModel;
}

/**
 * Finds the cheapest eligible model within the current provider.
 *
 * Downgrades never switch providers.
 * Frontier-required workloads are never downgraded.
 */
export function findDowngrade(
  workload: Workload,
): DowngradeRecommendation | null {
  const currentModel = getValidatedCurrentModel(workload);

  if (
    workload.qualityRequirement === "frontier_required"
  ) {
    return null;
  }

  const currentMonthlyCost = estimateMonthlyCost(
    workload,
    currentModel,
  );

  if (currentMonthlyCost <= 0) {
    return null;
  }

  const eligibleModels = MODEL_CATALOGUE.filter(
    (model) => {
      if (model.provider !== currentModel.provider) {
        return false;
      }

      if (model.id === currentModel.id) {
        return false;
      }

      if (
        !model.supportedTasks.includes(workload.taskType)
      ) {
        return false;
      }

      if (
        !isQualityAcceptable(
          model.qualityTier,
          workload.qualityRequirement,
        )
      ) {
        return false;
      }

      return (
        estimateMonthlyCost(workload, model) <
        currentMonthlyCost
      );
    },
  );

  if (eligibleModels.length === 0) {
    return null;
  }

  eligibleModels.sort(
    (a, b) =>
      estimateMonthlyCost(workload, a) -
      estimateMonthlyCost(workload, b),
  );

  const recommendedModel = eligibleModels[0];

  const optimizedMonthlyCost = estimateMonthlyCost(
    workload,
    recommendedModel,
  );

  const monthlySavings =
    currentMonthlyCost - optimizedMonthlyCost;

  return {
    model: recommendedModel,
    recommendedModel,
    originalCost: currentMonthlyCost,
    currentMonthlyCost,
    optimizedCost: optimizedMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    savingsPercentage:
      (monthlySavings / currentMonthlyCost) * 100,
  };
}

/**
 * Estimates prompt caching savings.
 *
 * Assumptions:
 * - One initial cache write for the shared prefix.
 * - Subsequent requests read the cached prefix.
 * - Non-repeated input tokens retain standard pricing.
 */
export function calculateCachingSavings(
  workload: Workload,
  model: ModelPricing,
): CachingRecommendation | null {
  validatePercentage(
    workload.repeatedPrefixPercentage,
    "Repeated prefix percentage",
  );

  if (
    !model.supportsCaching ||
    model.cacheReadPricePerMillion === undefined
  ) {
    return null;
  }

  const originalInputCost =
    (workload.requestsPerMonth *
      workload.avgInputTokens *
      model.inputPricePerMillion) /
    1_000_000;

  const repeatedRatio =
    workload.repeatedPrefixPercentage / 100;

  if (
    repeatedRatio === 0 ||
    workload.requestsPerMonth <= 0 ||
    workload.avgInputTokens <= 0
  ) {
    return {
      originalInputCost,
      cacheWriteCost: 0,
      cacheReadCost: 0,
      cachedInputCost: originalInputCost,
      monthlySavings: 0,
      savingsPercentage: 0,
    };
  }

  const repeatedTokens =
    workload.avgInputTokens * repeatedRatio;

  const nonRepeatedTokens =
    workload.avgInputTokens - repeatedTokens;

  const cacheWritePrice =
    model.cacheWritePricePerMillion ??
    model.inputPricePerMillion;

  const cacheWriteCost =
    (repeatedTokens * cacheWritePrice) /
    1_000_000;

  const subsequentRequests = Math.max(
    0,
    workload.requestsPerMonth - 1,
  );

  const cacheReadCost =
    (subsequentRequests *
      repeatedTokens *
      model.cacheReadPricePerMillion) /
    1_000_000;

  const nonRepeatedInputCost =
    (workload.requestsPerMonth *
      nonRepeatedTokens *
      model.inputPricePerMillion) /
    1_000_000;

  const cachedInputCost =
    cacheWriteCost +
    cacheReadCost +
    nonRepeatedInputCost;

  const monthlySavings = Math.max(
    0,
    originalInputCost - cachedInputCost,
  );

  return {
    originalInputCost,
    cacheWriteCost,
    cacheReadCost,
    cachedInputCost,
    monthlySavings,
    savingsPercentage:
      originalInputCost > 0
        ? (monthlySavings / originalInputCost) * 100
        : 0,
  };
}

/**
 * Calculates batch savings on the delayable portion.
 */
export function calculateBatchSavings(
  workload: Workload,
  model: ModelPricing,
): BatchRecommendation | null {
  validatePercentage(
    workload.delayablePercentage,
    "Delayable percentage",
  );

  if (
    !model.supportsBatch ||
    model.batchInputMultiplier === undefined ||
    model.batchOutputMultiplier === undefined
  ) {
    return null;
  }

  const originalCost = estimateMonthlyCost(
    workload,
    model,
  );

  if (
    workload.delayablePercentage === 0 ||
    originalCost === 0
  ) {
    return {
      originalCost,
      batchCost: originalCost,
      monthlySavings: 0,
      savingsPercentage: 0,
    };
  }

  const delayableRatio =
    workload.delayablePercentage / 100;

  const inputCost =
    (workload.requestsPerMonth *
      workload.avgInputTokens *
      model.inputPricePerMillion) /
    1_000_000;

  const outputCost =
    (workload.requestsPerMonth *
      workload.avgOutputTokens *
      model.outputPricePerMillion) /
    1_000_000;

  const normalRatio = 1 - delayableRatio;

  const batchCost =
    inputCost *
      (normalRatio +
        delayableRatio * model.batchInputMultiplier) +
    outputCost *
      (normalRatio +
        delayableRatio * model.batchOutputMultiplier);

  const monthlySavings = Math.max(
    0,
    originalCost - batchCost,
  );

  return {
    originalCost,
    batchCost,
    monthlySavings,
    savingsPercentage:
      originalCost > 0
        ? (monthlySavings / originalCost) * 100
        : 0,
  };
}

/**
 * Routes a portion of easy requests to a cheaper small model.
 *
 * The routed model may belong to another provider.
 * The original model handles the remaining requests.
 * Frontier-required workloads are never routed to small models.
 */
export function findSmartRoute(
  workload: Workload,
): SmartRoutingRecommendation | null {
  const currentModel = getValidatedCurrentModel(workload);

  if (
    workload.qualityRequirement === "frontier_required"
  ) {
    return null;
  }

  const currentMonthlyCost = estimateMonthlyCost(
    workload,
    currentModel,
  );

  if (currentMonthlyCost <= 0) {
    return null;
  }

  const routedPercentage = SMART_ROUTING_SPLIT;
  const routedRatio = routedPercentage / 100;

  const candidates = MODEL_CATALOGUE.filter(
    (model) => {
      if (model.id === currentModel.id) {
        return false;
      }

      if (model.provider === currentModel.provider) {
        return false;
      }

      if (model.qualityTier !== "small") {
        return false;
      }

      if (
        !model.supportedTasks.includes(workload.taskType)
      ) {
        return false;
      }

      return (
        estimateMonthlyCost(workload, model) <
        currentMonthlyCost
      );
    },
  );

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort(
    (a, b) =>
      estimateMonthlyCost(workload, a) -
      estimateMonthlyCost(workload, b),
  );

  const recommendedModel = candidates[0];

  const routedWorkload: Workload = {
    ...workload,
    requestsPerMonth:
      workload.requestsPerMonth * routedRatio,
  };

  const retainedWorkload: Workload = {
    ...workload,
    requestsPerMonth:
      workload.requestsPerMonth * (1 - routedRatio),
  };

  const routedCost = estimateMonthlyCost(
    routedWorkload,
    recommendedModel,
  );

  const retainedCost = estimateMonthlyCost(
    retainedWorkload,
    currentModel,
  );

  const recommendedMonthlyCost =
    retainedCost + routedCost;

  const monthlySavings =
    currentMonthlyCost - recommendedMonthlyCost;

  if (monthlySavings <= 0) {
    return null;
  }

  return {
    model: recommendedModel,
    recommendedModel,
    currentModel,
    originalCost: currentMonthlyCost,
    currentMonthlyCost,
    optimizedCost: recommendedMonthlyCost,
    recommendedMonthlyCost,
    monthlySavings,
    savingsPercentage:
      (monthlySavings / currentMonthlyCost) * 100,
    routedPercentage,
    routedRequestsPerMonth:
      workload.requestsPerMonth * routedRatio,
  };
}
