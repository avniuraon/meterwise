
"use client";

import { useEffect, useState } from "react";
import type { Workload } from "../lib/pricing/types";
import { MODEL_CATALOGUE } from "../lib/pricing/catalogue";
import { aggregateWorkloads } from "../lib/engine/aggregate";
import { calculateWorkloadCost } from "../lib/engine/calculate";

const STORAGE_KEY = "meterwise-workloads";

const TASK_TYPES = [
  { value: "chat", label: "Chat" },
  { value: "classification", label: "Classification" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code generation" },
  { value: "rag", label: "RAG" },
  { value: "agentic", label: "Agentic" },
] as const;

const QUALITY_OPTIONS = [
  { value: "frontier_required", label: "Frontier quality required" },
  { value: "good_enough", label: "Good enough" },
  { value: "cheapest_possible", label: "Cheapest possible" },
] as const;

const inputClass =
  "mt-2 w-full rounded-lg border border-white/10 bg-[#18181b] px-3 py-3 text-sm text-white outline-none transition focus:border-blue-500";

const labelClass = "text-sm font-medium text-gray-300";

const defaultModel = MODEL_CATALOGUE[0];

type AggregateResult = ReturnType<typeof aggregateWorkloads>;

type ModelAlternative = {
  name: string;
  provider: string;
  cost: number;
  savings: number;
};

function createWorkload(id: string): Workload {
  return {
    id,
    provider: defaultModel.provider,
    modelId: defaultModel.id,
    requestsPerMonth: 10000,
    avgInputTokens: 1000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPercentage: 40,
    delayablePercentage: 30,
  };
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function getTopAlternatives(
  workload: Workload
): ModelAlternative[] {
  const currentModel = MODEL_CATALOGUE.find(
    (model) => model.id === workload.modelId
  );

  if (!currentModel) return [];

  const currentCost = calculateWorkloadCost(
    workload,
    currentModel
  ).totalCost;

  return MODEL_CATALOGUE
    .filter((model) => {
      if (model.id === currentModel.id) return false;

      if (!model.supportedTasks.includes(workload.taskType)) {
        return false;
      }

      if (
        workload.qualityRequirement === "frontier_required" &&
        model.qualityTier !== "frontier"
      ) {
        return false;
      }

      if (
        workload.qualityRequirement === "good_enough" &&
        model.qualityTier === "small"
      ) {
        return false;
      }

      return true;
    })
    .map((model) => {
      const candidateWorkload: Workload = {
        ...workload,
        modelId: model.id,
        provider: model.provider,
      };

      const cost = calculateWorkloadCost(
        candidateWorkload,
        model
      ).totalCost;

      return {
        name: model.name,
        provider: model.provider,
        cost,
        savings: currentCost - cost,
      };
    })
    .filter((model) => model.savings > 0)
    .sort((a, b) => a.cost - b.cost)
    .slice(0, 3);
}

function validateWorkloads(workloads: Workload[]) {
  if (workloads.length === 0) {
    throw new Error("Add at least one workload.");
  }

  for (const workload of workloads) {
    const model = MODEL_CATALOGUE.find(
      (item) => item.id === workload.modelId
    );

    if (!model || model.provider !== workload.provider) {
      throw new Error("A selected model is invalid.");
    }

    if (
      !Number.isInteger(workload.requestsPerMonth) ||
      workload.requestsPerMonth <= 0
    ) {
      throw new Error(
        "Requests per month must be a positive integer."
      );
    }

    if (
      !Number.isFinite(workload.avgInputTokens) ||
      workload.avgInputTokens < 0
    ) {
      throw new Error("Input tokens cannot be negative.");
    }

    if (
      !Number.isFinite(workload.avgOutputTokens) ||
      workload.avgOutputTokens < 0
    ) {
      throw new Error("Output tokens cannot be negative.");
    }

    if (
      !Number.isFinite(workload.repeatedPrefixPercentage) ||
      workload.repeatedPrefixPercentage < 0 ||
      workload.repeatedPrefixPercentage > 100
    ) {
      throw new Error(
        "Repeated prefix must be between 0 and 100."
      );
    }

    if (
      !Number.isFinite(workload.delayablePercentage) ||
      workload.delayablePercentage < 0 ||
      workload.delayablePercentage > 100
    ) {
      throw new Error(
        "Delayable percentage must be between 0 and 100."
      );
    }
  }
}

export default function WorkloadForm() {
  const [workloads, setWorkloads] = useState<Workload[]>([
    createWorkload("workload-1"),
  ]);

  const [results, setResults] =
    useState<AggregateResult | null>(null);

  const [error, setError] = useState("");
  const [storageLoaded, setStorageLoaded] = useState(false);

  // Restore workloads from localStorage.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed: unknown = JSON.parse(saved);

        if (Array.isArray(parsed) && parsed.length > 0) {
          setWorkloads(parsed as Workload[]);
        }
      }
    } catch {
      console.error("Could not restore saved workloads.");
    } finally {
      setStorageLoaded(true);
    }
  }, []);

  // Save workloads whenever they change.
  useEffect(() => {
    if (!storageLoaded) return;

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(workloads)
      );
    } catch {
      setError("Could not save workloads in this browser.");
    }
  }, [workloads, storageLoaded]);

  function updateWorkload(
    id: string,
    field: keyof Workload,
    value: string | number
  ) {
    setWorkloads((current) =>
      current.map((workload) => {
        if (workload.id !== id) return workload;

        const updated = { ...workload };

        if (field === "modelId" && typeof value === "string") {
          const selectedModel = MODEL_CATALOGUE.find(
            (model) => model.id === value
          );

          if (selectedModel) {
            updated.modelId = selectedModel.id;
            updated.provider = selectedModel.provider;
          }
        } else if (field === "taskType") {
          updated.taskType = value as Workload["taskType"];
        } else if (field === "qualityRequirement") {
          updated.qualityRequirement =
            value as Workload["qualityRequirement"];
        } else if (typeof value === "number") {
          if (field === "requestsPerMonth") {
            updated.requestsPerMonth = value;
          } else if (field === "avgInputTokens") {
            updated.avgInputTokens = value;
          } else if (field === "avgOutputTokens") {
            updated.avgOutputTokens = value;
          } else if (field === "repeatedPrefixPercentage") {
            updated.repeatedPrefixPercentage = value;
          } else if (field === "delayablePercentage") {
            updated.delayablePercentage = value;
          }
        }

        return updated;
      })
    );

    setResults(null);
    setError("");
  }

  function addWorkload() {
    setWorkloads((current) => [
      ...current,
      createWorkload(
        `workload-${Date.now()}-${current.length}`
      ),
    ]);

    setResults(null);
  }

  function removeWorkload(id: string) {
    setWorkloads((current) =>
      current.filter((workload) => workload.id !== id)
    );

    setResults(null);
  }

  function clearWorkloads() {
    setWorkloads([createWorkload("workload-1")]);
    setResults(null);
    setError("");
  }

  function analyzeCosts() {
    setError("");
    setResults(null);

    try {
      validateWorkloads(workloads);
      setResults(aggregateWorkloads(workloads));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to calculate costs."
      );
    }
  }

  return (
    <section className="px-5 py-16 text-white">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-blue-400">
            Cost analysis
          </p>

          <h2 className="text-3xl font-bold md:text-4xl">
            What are you spending on AI?
          </h2>

          <p className="mt-3 max-w-2xl text-gray-400">
            Add your LLM workloads and discover opportunities
            to reduce your API spending.
          </p>
        </div>

        <div className="space-y-6">
          {workloads.map((workload, index) => (
            <div
              key={workload.id}
              className="rounded-2xl border border-white/10 bg-[#111113] p-6"
            >
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold">
                    Workload {index + 1}
                  </h3>

                  <p className="mt-1 text-sm text-gray-500">
                    Configure your model usage
                  </p>
                </div>

                {workloads.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeWorkload(workload.id)}
                    className="rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-400/10"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    Current model
                  </label>

                  <select
                    className={inputClass}
                    value={workload.modelId}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "modelId",
                        event.target.value
                      )
                    }
                  >
                    {MODEL_CATALOGUE.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.provider.toUpperCase()} — {model.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Task type
                  </label>

                  <select
                    className={inputClass}
                    value={workload.taskType}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "taskType",
                        event.target.value
                      )
                    }
                  >
                    {TASK_TYPES.map((task) => (
                      <option key={task.value} value={task.value}>
                        {task.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Requests per month
                  </label>

                  <input
                    type="number"
                    min="1"
                    className={inputClass}
                    value={workload.requestsPerMonth}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "requestsPerMonth",
                        Number(event.target.value)
                      )
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Average input tokens per request
                  </label>

                  <input
                    type="number"
                    min="0"
                    className={inputClass}
                    value={workload.avgInputTokens}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "avgInputTokens",
                        Number(event.target.value)
                      )
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Average output tokens per request
                  </label>

                  <input
                    type="number"
                    min="0"
                    className={inputClass}
                    value={workload.avgOutputTokens}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "avgOutputTokens",
                        Number(event.target.value)
                      )
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Quality requirement
                  </label>

                  <select
                    className={inputClass}
                    value={workload.qualityRequirement}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "qualityRequirement",
                        event.target.value
                      )
                    }
                  >
                    {QUALITY_OPTIONS.map((option) => (
                      <option
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Repeated prompt prefix:{" "}
                    {workload.repeatedPrefixPercentage}%
                  </label>

                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    className="mt-4 w-full accent-blue-500"
                    value={workload.repeatedPrefixPercentage}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "repeatedPrefixPercentage",
                        Number(event.target.value)
                      )
                    }
                  />

                  <p className="mt-2 text-xs text-gray-500">
                    How much of your input is repeated across requests?
                  </p>
                </div>

                <div>
                  <label className={labelClass}>
                    Delayable requests:{" "}
                    {workload.delayablePercentage}%
                  </label>

                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    className="mt-4 w-full accent-blue-500"
                    value={workload.delayablePercentage}
                    onChange={(event) =>
                      updateWorkload(
                        workload.id,
                        "delayablePercentage",
                        Number(event.target.value)
                      )
                    }
                  />

                  <p className="mt-2 text-xs text-gray-500">
                    How much of your workload can wait for batch processing?
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-4">
          <button
            type="button"
            onClick={addWorkload}
            className="rounded-xl border border-white/15 px-6 py-3 text-sm font-semibold hover:bg-white/5"
          >
            + Add another workload
          </button>

          <button
            type="button"
            onClick={analyzeCosts}
            className="rounded-xl bg-blue-600 px-8 py-3 text-sm font-semibold hover:bg-blue-500"
          >
            Analyze my costs →
          </button>

          <button
            type="button"
            onClick={clearWorkloads}
            className="rounded-xl px-5 py-3 text-sm text-gray-400 hover:bg-white/5"
          >
            Reset all
          </button>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {results && (
          <ResultsDashboard
            results={results}
            workloads={workloads}
          />
        )}
      </div>
    </section>
  );
}

function ResultsDashboard({
  results,
  workloads,
}: {
  results: AggregateResult;
  workloads: Workload[];
}) {
  const levers = [
    {
      name: "Model replacement",
      value: results.downgradeSavings + results.routingSavings,
    },
    { name: "Prompt caching", value: results.cachingSavings },
    { name: "Batch processing", value: results.batchSavings },
    {
      name: "Committed capacity",
      value: results.committedCapacitySavings,
    },
  ];

  const maxLever = Math.max(
    ...levers.map((lever) => lever.value),
    0
  );

  return (
    <div className="mt-12 space-y-6">
      <div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-blue-400">
          Your results
        </p>

        <h2 className="text-3xl font-bold">
          Your potential savings
        </h2>

        <p className="mt-2 text-sm text-gray-400">
          Analysis of {results.workloadCount} workload(s)
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          label="Current monthly cost"
          value={formatCurrency(results.baselineCost)}
        />

        <MetricCard
          label="Optimized monthly cost"
          value={formatCurrency(results.optimizedCost)}
        />

        <MetricCard
          label="Monthly savings"
          value={formatCurrency(results.monthlySavings)}
          highlight
          subtitle={`${results.savingsPercentage.toFixed(1)}% reduction`}
        />
      </div>

      <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-6">
        <p className="text-sm text-blue-300">
          Estimated annual savings
        </p>

        <p className="mt-2 text-3xl font-bold text-blue-400">
          {formatCurrency(results.annualSavings)}
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#111113] p-6">
        <h3 className="mb-5 text-lg font-semibold">
          Where your savings come from
        </h3>

        <div className="space-y-5">
          {levers.map((lever) => (
            <div key={lever.name}>
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-gray-300">
                  {lever.name}
                </span>

                <span>{formatCurrency(lever.value)}</span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-blue-500"
                  style={{
                    width: `${
                      maxLever > 0
                        ? (lever.value / maxLever) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#111113] p-6">
        <h3 className="mb-5 text-lg font-semibold">
          Workload breakdown
        </h3>

        <div className="space-y-5">
          {results.workloadBreakdowns.map((item, index) => (
            <div
              key={item.workloadId}
              className="border-b border-white/10 pb-5 last:border-0 last:pb-0"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  Workload {index + 1}
                </span>

                <span className="font-semibold text-blue-400">
                  {formatCurrency(item.breakdown.totalSavings)} saved
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-gray-500">Before</p>
                  <p>
                    {formatCurrency(item.breakdown.baselineCost)}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">After</p>
                  <p>
                    {formatCurrency(item.breakdown.optimizedCost)}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs text-gray-400">
                <SavingLine
                  label="Model downgrade"
                  value={item.breakdown.downgradeSavings}
                />

                <SavingLine
                  label="Smart routing"
                  value={item.breakdown.routingSavings}
                />

                <SavingLine
                  label="Caching"
                  value={item.breakdown.cachingSavings}
                />

                <SavingLine
                  label="Batch"
                  value={item.breakdown.batchSavings}
                />

                <SavingLine
                  label="Committed capacity"
                  value={item.breakdown.committedCapacitySavings}
                />
              </div>

              <ModelAlternatives workload={workloads[index]} />
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-gray-500">
        Estimates use the currently configured pricing catalogue
        and optimization assumptions. Model quality, provider
        eligibility, caching behavior, batch availability, and
        committed-capacity terms must be verified before treating
        savings as guaranteed.
      </p>
    </div>
  );
}

function MetricCard({
  label,
  value,
  highlight = false,
  subtitle,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  subtitle?: string;
}) {
  return (
    <div
      className={`rounded-2xl border p-6 ${
        highlight
          ? "border-blue-500/30 bg-blue-500/10"
          : "border-white/10 bg-[#111113]"
      }`}
    >
      <p className="text-sm text-gray-400">{label}</p>

      <p
        className={`mt-3 text-2xl font-bold ${
          highlight ? "text-blue-400" : ""
        }`}
      >
        {value}
      </p>

      {subtitle && (
        <p className="mt-2 text-sm text-gray-400">
          {subtitle}
        </p>
      )}
    </div>
  );
}

function SavingLine({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span>{formatCurrency(value)}</span>
    </div>
  );
}

function ModelAlternatives({
  workload,
}: {
  workload: Workload;
}) {
  const alternatives = getTopAlternatives(workload);

  return (
    <div className="mt-5">
      <h4 className="mb-3 text-sm font-semibold text-gray-300">
        Cheaper model alternatives
      </h4>

      {alternatives.length === 0 ? (
        <p className="text-xs text-gray-500">
          No cheaper eligible alternatives found under the
          current quality policy.
        </p>
      ) : (
        <div className="space-y-2">
          {alternatives.map((model) => (
            <div
              key={`${model.provider}-${model.name}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-3 text-xs"
            >
              <div>
                <p className="font-medium text-gray-200">
                  {model.name}
                </p>

                <p className="mt-1 text-gray-500">
                  {model.provider}
                </p>
              </div>

              <div className="text-right">
                <p>{formatCurrency(model.cost)}/mo</p>

                <p className="mt-1 text-green-400">
                  Save {formatCurrency(model.savings)}/mo
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
