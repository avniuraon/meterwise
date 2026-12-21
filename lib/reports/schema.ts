
import { z } from "zod";

const money = z.number().finite().min(0);
const percentage = z.number().finite().min(0).max(100);

export const ReportWorkloadSchema = z.object({
  id: z.string().max(100),
  provider: z.string().max(50),
  modelId: z.string().max(150),
  requestsPerMonth: z.number().int().nonnegative(),
  avgInputTokens: z.number().int().nonnegative(),
  avgOutputTokens: z.number().int().nonnegative(),
  taskType: z.string().max(80),
  currentCost: money,
  optimizedCost: money,
  savings: z.number().finite(),
  recommendation: z.string().max(300).default(""),
  reason: z.string().max(500).default(""),
});

export const ReportSchema = z.object({
  version: z.literal(1),
  currency: z.literal("USD"),
  generatedAt: z.string().datetime(),

  totals: z.object({
    workloadCount: z.number().int().nonnegative(),
    baselineCost: money,
    optimizedCost: money,
    monthlySavings: z.number().finite(),
    annualSavings: z.number().finite(),
    savingsPercentage: percentage,
  }),

  levers: z.object({
    downgrade: money,
    caching: money,
    batch: money,
    routing: money,
    committedCapacity: money,
  }),

  workloads: z.array(ReportWorkloadSchema).max(100),
});

export const CreateReportRequestSchema = z.object({
  report: ReportSchema,
});

export type PublicReport = z.infer<typeof ReportSchema>;
export type ReportWorkload = z.infer<typeof ReportWorkloadSchema>;
