
import type {
  ModelPricing,
  Workload,
} from "../pricing/types";

import {
  MODEL_CATALOGUE,
  getModelById,
} from "../pricing/catalogue";

export interface DowngradeRecommendation {
  currentModel: ModelPricing;
  recommendedModel: ModelPricing;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

/**
 * Calculates monthly token cost for one workload.
 * Prices are USD per million tokens.
 */
function estimateMonthlyCost(
  workload: Workload,
  model: ModelPricing,
): number {
  const inputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const outputTokens =
    workload.requestsPerMonth * workload.avgOutputTokens;

  return (
    (inputTokens / 1_000_000) * model.inputPricePerMillion +
    (outputTokens / 1_000_000) * model.outputPricePerMillion
  );
}

/**
 * Determines which quality tiers are acceptable.
 *
 * frontier_required  -> frontier only
 * good_enough        -> frontier or mid
 * cheapest_possible  -> any tier
 */
function isQualityAcceptable(
  tier: ModelPricing["qualityTier"],
  requirement: Workload["qualityRequirement"],
): boolean {
  switch (requirement) {
    case "frontier_required":
      return tier === "frontier";

    case "good_enough":
      return tier === "frontier" || tier === "mid";

    case "cheapest_possible":
      return true;

    default:
      return false;
  }
}

/**
 * Finds the cheapest eligible model from the same provider.
 */
export function findDowngrade(
  workload: Workload,
): DowngradeRecommendation | null {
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

  const currentMonthlyCost = estimateMonthlyCost(
    workload,
    currentModel,
  );

  const candidates = MODEL_CATALOGUE.filter((model) => {
    return (
      model.provider === workload.provider &&
      model.supportedTasks.includes(workload.taskType) &&
      isQualityAcceptable(
        model.qualityTier,
        workload.qualityRequirement,
      ) &&
      model.id !== currentModel.id &&
      estimateMonthlyCost(workload, model) < currentMonthlyCost
    );
  });

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort(
    (a, b) =>
      estimateMonthlyCost(workload, a) -
      estimateMonthlyCost(workload, b),
  );

  const recommendedModel = candidates[0];

  const optimizedMonthlyCost = estimateMonthlyCost(
    workload,
    recommendedModel,
  );

  const monthlySavings =
    currentMonthlyCost - optimizedMonthlyCost;

  return {
    currentModel,
    recommendedModel,
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    savingsPercentage:
      currentMonthlyCost > 0
        ? (monthlySavings / currentMonthlyCost) * 100
        : 0,
  };
}

// ---------------- PROMPT CACHING ----------------

export interface CachingRecommendation {
  model: ModelPricing;
  originalInputCost: number;
  cachedInputCost: number;
  cacheWriteCost: number;
  cacheReadCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

/**
 * Estimates monthly prompt caching savings.
 *
 * Assumptions:
 * - The repeated prefix is identical across requests.
 * - The first request writes the repeated prefix.
 * - Subsequent requests read the cached prefix.
 * - The cache remains reusable throughout the month.
 *
 * This is an estimate, not an exact provider invoice.
 * Real cache expiry and minimum token requirements vary.
 */
export function calculateCachingSavings(
  workload: Workload,
  model: ModelPricing,
): CachingRecommendation | null {
  if (!model.supportsCaching) {
    return null;
  }

  if (model.cacheReadPricePerMillion === undefined) {
    return null;
  }

  const repeatedPercentage =
    workload.repeatedPrefixPercentage;

  if (
    !Number.isFinite(repeatedPercentage) ||
    repeatedPercentage < 0 ||
    repeatedPercentage > 100
  ) {
    throw new Error(
      "Repeated prefix percentage must be between 0 and 100.",
    );
  }

  if (
    !Number.isFinite(workload.requestsPerMonth) ||
    workload.requestsPerMonth < 0
  ) {
    throw new Error(
      "Requests per month must be a non-negative number.",
    );
  }

  if (workload.requestsPerMonth === 0) {
    return null;
  }

  const totalInputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const repeatedInputTokens =
    totalInputTokens * (repeatedPercentage / 100);

  const normalInputTokens =
    totalInputTokens - repeatedInputTokens;

  const originalInputCost =
    (totalInputTokens / 1_000_000) *
    model.inputPricePerMillion;

  const normalInputCost =
    (normalInputTokens / 1_000_000) *
    model.inputPricePerMillion;

  // Repeated prefix tokens in the first request.
  const firstRequestRepeatedTokens =
    workload.avgInputTokens * (repeatedPercentage / 100);

  // Use the configured write price.
  // If no write price is available, conservatively
  // assume the initial write costs normal input pricing.
  const cacheWritePrice =
    model.cacheWritePricePerMillion ??
    model.inputPricePerMillion;

  const cacheWriteCost =
    (firstRequestRepeatedTokens / 1_000_000) *
    cacheWritePrice;

  // All remaining requests read the cached prefix.
  const subsequentRepeatedTokens =
    Math.max(0, workload.requestsPerMonth - 1) *
    firstRequestRepeatedTokens;

  const cacheReadCost =
    (subsequentRepeatedTokens / 1_000_000) *
    model.cacheReadPricePerMillion;

  const cachedInputCost =
    normalInputCost +
    cacheWriteCost +
    cacheReadCost;

  const monthlySavings =
    originalInputCost - cachedInputCost;

  return {
    model,
    originalInputCost,
    cachedInputCost,
    cacheWriteCost,
    cacheReadCost,
    monthlySavings,
    savingsPercentage:
      originalInputCost > 0
        ? (monthlySavings / originalInputCost) * 100
        : 0,
  };
}

// ---------------- BATCH PROCESSING ----------------

export interface BatchRecommendation {
  model: ModelPricing;
  originalCost: number;
  batchCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

/**
 * Estimates savings from batch processing.
 * Only the delayable percentage receives batch pricing.
 */
export function calculateBatchSavings(
  workload: Workload,
  model: ModelPricing,
): BatchRecommendation | null {
  if (!model.supportsBatch) {
    return null;
  }

  if (
    model.batchInputMultiplier === undefined ||
    model.batchOutputMultiplier === undefined
  ) {
    return null;
  }

  const delayablePercentage =
    workload.delayablePercentage;

  if (
    !Number.isFinite(delayablePercentage) ||
    delayablePercentage < 0 ||
    delayablePercentage > 100
  ) {
    throw new Error(
      "Delayable percentage must be between 0 and 100.",
    );
  }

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

  const originalCost = inputCost + outputCost;

  const batchShare = delayablePercentage / 100;
  const normalShare = 1 - batchShare;

  const batchCost =
    originalCost * normalShare +
    (
      inputCost * model.batchInputMultiplier +
      outputCost * model.batchOutputMultiplier
    ) * batchShare;

  const monthlySavings =
    originalCost - batchCost;

  return {
    model,
    originalCost,
    batchCost,
    monthlySavings,
    savingsPercentage:
      originalCost > 0
        ? (monthlySavings / originalCost) * 100
        : 0,
  };
}

// ---------------- SMART ROUTING ----------------

export interface SmartRoutingRecommendation {
  currentModel: ModelPricing;
  recommendedModel: ModelPricing;
  currentMonthlyCost: number;
  recommendedMonthlyCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

/**
 * Finds a cheaper model from a different provider.
 *
 * Quality tiers are provisional routing policies,
 * not verified benchmark equivalences.
 */
export function findSmartRoute(
  workload: Workload,
): SmartRoutingRecommendation | null {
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

  const currentMonthlyCost = estimateMonthlyCost(
    workload,
    currentModel,
  );

  const candidates = MODEL_CATALOGUE.filter((model) => {
    return (
      model.provider !== currentModel.provider &&
      model.supportedTasks.includes(workload.taskType) &&
      isQualityAcceptable(
        model.qualityTier,
        workload.qualityRequirement,
      ) &&
      estimateMonthlyCost(workload, model) < currentMonthlyCost
    );
  });

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort(
    (a, b) =>
      estimateMonthlyCost(workload, a) -
      estimateMonthlyCost(workload, b),
  );

  const recommendedModel = candidates[0];

  const recommendedMonthlyCost = estimateMonthlyCost(
    workload,
    recommendedModel,
  );

  const monthlySavings =
    currentMonthlyCost - recommendedMonthlyCost;

  return {
    currentModel,
    recommendedModel,
    currentMonthlyCost,
    recommendedMonthlyCost,
    monthlySavings,
    savingsPercentage:
      currentMonthlyCost > 0
        ? (monthlySavings / currentMonthlyCost) * 100
        : 0,
  };
}
