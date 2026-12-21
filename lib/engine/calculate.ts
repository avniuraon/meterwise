
import type { ModelPricing, Workload } from "../pricing/types";

const COMMITTED_CAPACITY_DISCOUNT = 0.2;
const PRICE_DIVISOR = 1_000_000;

export interface WorkloadCostResult {
  baselineCost: number;
  totalCost: number;
  optimizedCost: number;
  inputCost: number;
  outputCost: number;
  cachingSavings: number;
  batchSavings: number;
  committedCapacitySavings: number;
}

function validateWorkload(
  workload: Workload,
  model: ModelPricing
): void {
  if (workload.provider !== model.provider) {
    throw new Error("Workload provider does not match model provider");
  }

  if (workload.modelId !== model.id) {
    throw new Error("Workload model ID does not match model");
  }

  const counts = [
    workload.requestsPerMonth,
    workload.avgInputTokens,
    workload.avgOutputTokens,
  ];

  if (
    counts.some(
      (value) => !Number.isFinite(value) || value < 0
    )
  ) {
    throw new Error("Invalid request or token count");
  }

  const percentages = [
    workload.repeatedPrefixPercentage,
    workload.delayablePercentage,
  ];

  if (
    percentages.some(
      (value) =>
        !Number.isFinite(value) || value < 0 || value > 100
    )
  ) {
    throw new Error("Percentages must be between 0 and 100");
  }

  const prices = [
    model.inputPricePerMillion,
    model.outputPricePerMillion,
  ];

  if (
    prices.some(
      (value) => !Number.isFinite(value) || value < 0
    )
  ) {
    throw new Error("Invalid model pricing");
  }
}

function calculateTokenCost(
  tokens: number,
  pricePerMillion: number
): number {
  return (tokens / PRICE_DIVISOR) * pricePerMillion;
}

export function calculateWorkloadCost(
  workload: Workload,
  model: ModelPricing
): WorkloadCostResult {
  validateWorkload(workload, model);

  const inputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const outputTokens =
    workload.requestsPerMonth * workload.avgOutputTokens;

  const inputCost = calculateTokenCost(
    inputTokens,
    model.inputPricePerMillion
  );

  const outputCost = calculateTokenCost(
    outputTokens,
    model.outputPricePerMillion
  );

  const baselineCost = inputCost + outputCost;

  let remainingCost = baselineCost;
  let cachingSavings = 0;
  let batchSavings = 0;

  // Prompt caching
  if (
    model.supportsCaching &&
    model.cacheReadPricePerMillion !== undefined &&
    model.cacheWritePricePerMillion !== undefined &&
    workload.requestsPerMonth > 1
  ) {
    const repeatedShare =
      workload.repeatedPrefixPercentage / 100;

    const repeatedTokens = inputTokens * repeatedShare;
    const nonRepeatedTokens = inputTokens - repeatedTokens;

    const nonRepeatedCost = calculateTokenCost(
      nonRepeatedTokens,
      model.inputPricePerMillion
    );

    const cacheWriteCost = calculateTokenCost(
      repeatedTokens / workload.requestsPerMonth,
      model.cacheWritePricePerMillion
    );

    const cacheReadCost = calculateTokenCost(
      repeatedTokens *
        (workload.requestsPerMonth - 1) /
        workload.requestsPerMonth,
      model.cacheReadPricePerMillion
    );

    const cachedInputCost =
      nonRepeatedCost + cacheWriteCost + cacheReadCost;

    cachingSavings = Math.max(
      0,
      inputCost - cachedInputCost
    );

    remainingCost -= cachingSavings;
  }

  // Batch processing
  if (
    model.supportsBatch &&
    model.batchInputMultiplier !== undefined &&
    model.batchOutputMultiplier !== undefined
  ) {
    const multipliers = [
      model.batchInputMultiplier,
      model.batchOutputMultiplier,
    ];

    if (
      multipliers.some(
        (value) =>
          !Number.isFinite(value) || value < 0 || value > 1
      )
    ) {
      throw new Error("Invalid batch multiplier");
    }

    const delayableShare =
      workload.delayablePercentage / 100;

    const inputBatchSavings =
      inputCost *
      delayableShare *
      (1 - model.batchInputMultiplier);

    const outputBatchSavings =
      outputCost *
      delayableShare *
      (1 - model.batchOutputMultiplier);

    batchSavings = Math.min(
      remainingCost,
      Math.max(0, inputBatchSavings + outputBatchSavings)
    );

    remainingCost -= batchSavings;
  }

  // Committed capacity discount
  const committedCapacitySavings =
    remainingCost * COMMITTED_CAPACITY_DISCOUNT;

  remainingCost -= committedCapacitySavings;

  return {
    baselineCost,
    totalCost: baselineCost,
    optimizedCost: Math.max(0, remainingCost),
    inputCost,
    outputCost,
    cachingSavings,
    batchSavings,
    committedCapacitySavings,
  };
}

export function findDowngrade(
  workload: Workload,
  currentModel: ModelPricing,
  catalogue: ModelPricing[]
): ModelPricing | null {
  if (workload.qualityRequirement === "frontier_required") {
    return null;
  }

  const candidates = catalogue.filter((candidate) => {
    if (candidate.id === currentModel.id) return false;
    if (candidate.provider !== currentModel.provider) return false;
    if (!candidate.supportedTasks.includes(workload.taskType)) {
      return false;
    }

    if (
      workload.qualityRequirement === "good_enough" &&
      candidate.qualityTier === "small"
    ) {
      return false;
    }

    return true;
  });

  const currentCost = calculateWorkloadCost(
    workload,
    currentModel
  ).optimizedCost;

  const ranked = candidates
    .map((candidate) => ({
      model: candidate,
      cost: calculateWorkloadCost(workload, candidate).optimizedCost,
    }))
    .sort((a, b) => a.cost - b.cost);

  const cheapest = ranked[0];

  return cheapest && cheapest.cost < currentCost
    ? cheapest.model
    : null;
}

export function findSmartRoute(
  workload: Workload,
  currentModel: ModelPricing,
  catalogue: ModelPricing[]
): ModelPricing | null {
  const candidates = catalogue.filter((candidate) => {
    if (candidate.id === currentModel.id) return false;
    if (!candidate.supportedTasks.includes(workload.taskType)) {
      return false;
    }

    if (
      workload.qualityRequirement === "frontier_required" &&
      candidate.qualityTier !== "frontier"
    ) {
      return false;
    }

    if (
      workload.qualityRequirement === "good_enough" &&
      candidate.qualityTier === "small"
    ) {
      return false;
    }

    return true;
  });

  const currentCost = calculateWorkloadCost(
    workload,
    currentModel
  ).optimizedCost;

  const ranked = candidates
    .map((candidate) => ({
      model: candidate,
      cost: calculateWorkloadCost(workload, candidate).optimizedCost,
    }))
    .sort((a, b) => a.cost - b.cost);

  const cheapest = ranked[0];

  return cheapest && cheapest.cost < currentCost
    ? cheapest.model
    : null;
}
