
import type { ModelPricing, Workload } from "../pricing/types";
import { MODEL_CATALOGUE, getModelById } from "../pricing/catalogue";

/* -------------------------------------------------------------------------- */
/* MONTHLY COST                                                               */
/* -------------------------------------------------------------------------- */

export function estimateMonthlyCost(
  workload: Workload,
  model: ModelPricing,
): number {
  if (
    !Number.isFinite(workload.requestsPerMonth) ||
    workload.requestsPerMonth < 0 ||
    !Number.isFinite(workload.avgInputTokens) ||
    workload.avgInputTokens < 0 ||
    !Number.isFinite(workload.avgOutputTokens) ||
    workload.avgOutputTokens < 0
  ) {
    throw new Error("Workload values must be non-negative numbers.");
  }

  const inputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const outputTokens =
    workload.requestsPerMonth * workload.avgOutputTokens;

  return (
    (inputTokens / 1_000_000) * model.inputPricePerMillion +
    (outputTokens / 1_000_000) * model.outputPricePerMillion
  );
}

/* -------------------------------------------------------------------------- */
/* QUALITY CHECK                                                              */
/* -------------------------------------------------------------------------- */

export function isQualityAcceptable(
  qualityTier: ModelPricing["qualityTier"],
  requirement: Workload["qualityRequirement"],
): boolean {
  switch (requirement) {
    case "frontier_required":
      return qualityTier === "frontier";

    case "good_enough":
      return qualityTier === "frontier" || qualityTier === "mid";

    case "cheapest_possible":
      return true;

    default:
      return false;
  }
}

/* -------------------------------------------------------------------------- */
/* MODEL DOWNGRADE                                                            */
/* -------------------------------------------------------------------------- */

export interface DowngradeRecommendation {
  currentModel: ModelPricing;
  recommendedModel: ModelPricing;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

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
      model.id !== currentModel.id &&
      model.provider === currentModel.provider &&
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

/* -------------------------------------------------------------------------- */
/* CACHING                                                                    */
/* -------------------------------------------------------------------------- */

export interface CachingRecommendation {
  model: ModelPricing;
  originalInputCost: number;
  cacheWriteCost: number;
  cacheReadCost: number;
  cachedInputCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

export function calculateCachingSavings(
  workload: Workload,
  model: ModelPricing,
): CachingRecommendation | null {
  if (
    !model.supportsCaching ||
    model.cacheReadPricePerMillion === undefined
  ) {
    return null;
  }

  const percentage = workload.repeatedPrefixPercentage;

  if (
    !Number.isFinite(percentage) ||
    percentage < 0 ||
    percentage > 100
  ) {
    throw new Error(
      "Repeated prefix percentage must be between 0 and 100.",
    );
  }

  if (
    !Number.isFinite(workload.requestsPerMonth) ||
    workload.requestsPerMonth < 0 ||
    !Number.isFinite(workload.avgInputTokens) ||
    workload.avgInputTokens < 0
  ) {
    throw new Error("Invalid workload values for caching.");
  }

  const totalInputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const originalInputCost =
    (totalInputTokens / 1_000_000) *
    model.inputPricePerMillion;

  if (percentage === 0 || workload.requestsPerMonth <= 1) {
    return {
      model,
      originalInputCost,
      cacheWriteCost: 0,
      cacheReadCost: 0,
      cachedInputCost: originalInputCost,
      monthlySavings: 0,
      savingsPercentage: 0,
    };
  }

  const repeatedTokens =
    totalInputTokens * (percentage / 100);

  const firstRequestPrefixTokens =
    repeatedTokens / workload.requestsPerMonth;

  const subsequentCachedTokens =
    repeatedTokens - firstRequestPrefixTokens;

  const cacheWritePrice =
    model.cacheWritePricePerMillion ??
    model.inputPricePerMillion;

  const cacheWriteCost =
    (firstRequestPrefixTokens / 1_000_000) *
    cacheWritePrice;

  const cacheReadCost =
    (subsequentCachedTokens / 1_000_000) *
    model.cacheReadPricePerMillion;

  const nonRepeatedTokens =
    totalInputTokens - repeatedTokens;

  const nonRepeatedCost =
    (nonRepeatedTokens / 1_000_000) *
    model.inputPricePerMillion;

  const cachedInputCost =
    cacheWriteCost + cacheReadCost + nonRepeatedCost;

  const monthlySavings = Math.max(
    0,
    originalInputCost - cachedInputCost,
  );

  return {
    model,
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

/* -------------------------------------------------------------------------- */
/* BATCH PROCESSING                                                           */
/* -------------------------------------------------------------------------- */

export interface BatchRecommendation {
  model: ModelPricing;
  originalCost: number;
  batchCost: number;
  monthlySavings: number;
  savingsPercentage: number;
}

export function calculateBatchSavings(
  workload: Workload,
  model: ModelPricing,
): BatchRecommendation | null {
  if (
    !model.supportsBatch ||
    model.batchInputMultiplier === undefined ||
    model.batchOutputMultiplier === undefined
  ) {
    return null;
  }

  const percentage = workload.delayablePercentage;

  if (
    !Number.isFinite(percentage) ||
    percentage < 0 ||
    percentage > 100
  ) {
    throw new Error(
      "Delayable percentage must be between 0 and 100.",
    );
  }

  const inputMultiplier = model.batchInputMultiplier;
  const outputMultiplier = model.batchOutputMultiplier;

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

  const originalCost = estimateMonthlyCost(workload, model);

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

  const batchShare = percentage / 100;

  const inputSavings =
    inputCost * batchShare * (1 - inputMultiplier);

  const outputSavings =
    outputCost * batchShare * (1 - outputMultiplier);

  const monthlySavings = inputSavings + outputSavings;

  const batchCost = Math.max(
    0,
    originalCost - monthlySavings,
  );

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

/* -------------------------------------------------------------------------- */
/* SMART ROUTING                                                              */
/* -------------------------------------------------------------------------- */

export interface SmartRoutingRecommendation {
  currentModel: ModelPricing;
  recommendedModel: ModelPricing;
  currentMonthlyCost: number;
  recommendedMonthlyCost: number;
  routedPercentage: number;
  routedRequestsPerMonth: number;
  monthlySavings: number;
  savingsPercentage: number;
}

export const SMART_ROUTING_SPLIT = 30;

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

  if (workload.qualityRequirement === "frontier_required") {
    return null;
  }

  const currentMonthlyCost = estimateMonthlyCost(
    workload,
    currentModel,
  );

  const candidates = MODEL_CATALOGUE.filter((model) => {
    return (
      model.id !== currentModel.id &&
      model.provider !== currentModel.provider &&
      model.qualityTier === "small" &&
      model.supportedTasks.includes(workload.taskType) &&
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

  const routedPercentage = SMART_ROUTING_SPLIT;
  const routedShare = routedPercentage / 100;

  const routedRequestsPerMonth =
    workload.requestsPerMonth * routedShare;

  const recommendedModelCost = estimateMonthlyCost(
    workload,
    recommendedModel,
  );

  const recommendedMonthlyCost =
    currentMonthlyCost * (1 - routedShare) +
    recommendedModelCost * routedShare;

  const monthlySavings =
    currentMonthlyCost - recommendedMonthlyCost;

  return {
    currentModel,
    recommendedModel,
    currentMonthlyCost,
    recommendedMonthlyCost,
    routedPercentage,
    routedRequestsPerMonth,
    monthlySavings,
    savingsPercentage:
      currentMonthlyCost > 0
        ? (monthlySavings / currentMonthlyCost) * 100
        : 0,
  };
}
