import type { ModelPricing, Workload } from "../pricing/types";
import { MODEL_CATALOGUE } from "../pricing/catalogue";

export interface WorkloadCost {
  workloadId: string;
  modelName: string;

  totalInputTokens: number;
  totalOutputTokens: number;

  inputCost: number;
  outputCost: number;
  totalCost: number;
}

export interface BaselineResult {
  workloads: WorkloadCost[];
  totalMonthlyCost: number;
}

function validateWorkload(workload: Workload): void {
  const {
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
    repeatedPrefixPercentage,
    delayablePercentage,
  } = workload;

  if (
    !Number.isInteger(requestsPerMonth) ||
    requestsPerMonth < 0
  ) {
    throw new Error("Requests per month must be a non-negative integer.");
  }

  if (
    !Number.isFinite(avgInputTokens) ||
    avgInputTokens < 0 ||
    !Number.isFinite(avgOutputTokens) ||
    avgOutputTokens < 0
  ) {
    throw new Error("Token counts must be non-negative finite numbers.");
  }

  if (
    !Number.isFinite(repeatedPrefixPercentage) ||
    repeatedPrefixPercentage < 0 ||
    repeatedPrefixPercentage > 100
  ) {
    throw new Error("Repeated prefix percentage must be between 0 and 100.");
  }

  if (
    !Number.isFinite(delayablePercentage) ||
    delayablePercentage < 0 ||
    delayablePercentage > 100
  ) {
    throw new Error("Delayable percentage must be between 0 and 100.");
  }
}

export function calculateWorkloadCost(
  workload: Workload,
  model: ModelPricing
): WorkloadCost {
  validateWorkload(workload);

  if (workload.modelId !== model.id) {
    throw new Error("Workload model ID does not match pricing model.");
  }

  if (workload.provider !== model.provider) {
    throw new Error("Workload provider does not match pricing model.");
  }

  const totalInputTokens =
    workload.requestsPerMonth * workload.avgInputTokens;

  const totalOutputTokens =
    workload.requestsPerMonth * workload.avgOutputTokens;

  const inputCost =
    (totalInputTokens / 1_000_000) *
    model.inputPricePerMillion;

  const outputCost =
    (totalOutputTokens / 1_000_000) *
    model.outputPricePerMillion;

  const totalCost = inputCost + outputCost;

  return {
    workloadId: workload.id,
    modelName: model.name,

    totalInputTokens,
    totalOutputTokens,

    inputCost,
    outputCost,
    totalCost,
  };
}

export function calculateBaseline(
  workloads: Workload[],
  catalogue: ModelPricing[] = MODEL_CATALOGUE
): BaselineResult {
  const modelMap = new Map(
    catalogue.map((model) => [model.id, model])
  );

  const results = workloads.map((workload) => {
    const model = modelMap.get(workload.modelId);

    if (!model) {
      throw new Error(
        `Model not found in pricing catalogue: ${workload.modelId}`
      );
    }

    return calculateWorkloadCost(workload, model);
  });

  const totalMonthlyCost = results.reduce(
    (total, item) => total + item.totalCost,
    0
  );

  return {
    workloads: results,
    totalMonthlyCost,
  };
}