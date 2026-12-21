
import type { PublicReport } from "./schema";

export function sanitizeReport(report: PublicReport): PublicReport {
  const levers = report.levers;

  const activeLevers = [
    {
      name: "model downgrade",
      amount: levers.downgrade,
      explanation:
        "Lower-cost model selection contributes to the estimated savings.",
    },
    {
      name: "prompt caching",
      amount: levers.caching,
      explanation:
        "Prompt caching reduces costs by reusing repeated prompt prefixes.",
    },
    {
      name: "batch processing",
      amount: levers.batch,
      explanation:
        "Batch processing reduces costs for workloads that can tolerate delayed execution.",
    },
    {
      name: "smart routing",
      amount: levers.routing,
      explanation:
        "Smart routing directs eligible requests toward lower-cost models.",
    },
    {
      name: "committed capacity",
      amount: levers.committedCapacity,
      explanation:
        "Committed capacity applies the configured 20% discount assumption.",
    },
  ].filter((lever) => lever.amount > 0);

  const recommendation =
    activeLevers.length > 0
      ? activeLevers
          .sort((a, b) => b.amount - a.amount)
          .map((lever) => lever.explanation)
          .join(" ")
      : "Your workload is already close to the estimated optimized cost. Review your usage and pricing periodically.";

  return {
    ...report,
    workloads: report.workloads.map((workload) => ({
      ...workload,
      recommendation:
        workload.recommendation &&
        !workload.recommendation.toLowerCase().includes("review lower-cost")
          ? workload.recommendation
          : recommendation,
      reason:
        workload.reason ||
        `Estimated current cost: $${workload.currentCost.toFixed(2)} per month. Estimated optimized cost: $${workload.optimizedCost.toFixed(2)} per month.`,
    })),
  };
}
