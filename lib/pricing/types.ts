
/**
 * Meterwise - Model Pricing Types
 *
 * All prices are in USD per 1 million tokens.
 */

export type Provider =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type QualityTier =
  | "frontier"
  | "mid"
  | "small";

export type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code_generation"
  | "rag"
  | "agentic";

export type QualityRequirement =
  | "frontier_required"
  | "good_enough"
  | "cheapest_possible";

export interface ModelPricing {
  // Model identification
  id: string;
  name: string;
  provider: Provider;

  // Model capability
  qualityTier: QualityTier;
  supportedTasks: TaskType[];

  // Standard token pricing (USD per million tokens)
  inputPricePerMillion: number;
  outputPricePerMillion: number;

  // Prompt caching
  supportsCaching: boolean;
  cacheReadPricePerMillion?: number;
  cacheWritePricePerMillion?: number;

  // Batch processing
  supportsBatch: boolean;
  batchInputMultiplier?: number;
  batchOutputMultiplier?: number;

  // Pricing verification
  sourceUrl: string;
  verifiedAt: string;

  // Explicit pricing assumptions and limitations
  pricingNotes?: string;
  cachePricingNotes?: string;
  qualityNotes?: string;
}

export interface Workload {
  id: string;

  provider: Provider;
  modelId: string;

  requestsPerMonth: number;

  avgInputTokens: number;
  avgOutputTokens: number;

  taskType: TaskType;
  qualityRequirement: QualityRequirement;

  repeatedPrefixPercentage: number;
  delayablePercentage: number;
}

export interface CostBreakdown {
  baselineCost: number;
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  committedCapacitySavings: number;
  optimizedCost: number;
  totalSavings: number;
  savingsPercentage: number;
}
