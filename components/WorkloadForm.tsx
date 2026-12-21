
"use client";

import NaturalLanguageIntake from "./NaturalLanguageIntake";
import LeadCapture from "./LeadCapture";
import { useEffect, useState, type FormEvent } from "react";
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
  qualityTier: string;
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

function getTopAlternatives(workload: Workload): ModelAlternative[] {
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
        qualityTier: model.qualityTier,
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

    if (!model.supportedTasks.includes(workload.taskType)) {
      throw new Error(
        `${model.name} does not support the selected task type.`
      );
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

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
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
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(workloads)
      );
    } catch {
      console.error("Could not save workloads in this browser.");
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

  function importWorkloads(importedWorkloads: Workload[]) {
    setWorkloads((current) => [
      ...current,
      ...importedWorkloads,
    ]);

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

        <NaturalLanguageIntake onImport={importWorkloads} />

        <div className="mt-8 space-y-6">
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
  const [savingReport, setSavingReport] = useState(false);
  const [reportUrl, setReportUrl] = useState("");
  const [reportId, setReportId] = useState("");
  const [reportError, setReportError] = useState("");
  const [copied, setCopied] = useState(false);

  const levers = [
    { name: "Model downgrade", value: results.downgradeSavings },
    { name: "Smart routing", value: results.routingSavings },
    { name: "Prompt caching", value: results.cachingSavings },
    { name: "Batch processing", value: results.batchSavings },
    {
      name: "Committed capacity",
      value: results.committedCapacitySavings,
    },
  ];

  const contactUrl = process.env.NEXT_PUBLIC_METERLINE_CONTACT_URL;

  const savings = results.monthlySavings;
  const annualSavings = results.annualSavings;

  async function saveAndShareReport() {
    setSavingReport(true);
    setReportError("");
    setReportUrl("");
    setReportId("");
    setCopied(false);

    try {
      const workloadReports = results.workloadBreakdowns.map((item) => {
        const workload = workloads.find(
          (entry) => entry.id === item.workloadId
        );

        if (!workload) {
          throw new Error("Could not find workload details.");
        }

        const model = MODEL_CATALOGUE.find(
          (entry) => entry.id === workload.modelId
        );

        return {
          id: workload.id,
          provider: workload.provider,
          modelId: workload.modelId,
          requestsPerMonth: workload.requestsPerMonth,
          avgInputTokens: Math.round(workload.avgInputTokens),
          avgOutputTokens: Math.round(workload.avgOutputTokens),
          taskType: workload.taskType,
          currentCost: Math.max(0, item.breakdown.baselineCost),
          optimizedCost: Math.max(0, item.breakdown.optimizedCost),
          savings: item.breakdown.totalSavings,
          recommendation:
            item.breakdown.totalSavings > 0
              ? "Review lower-cost model alternatives and optimization opportunities."
              : "Retain the current configuration unless better alternatives become available.",
          reason: `Current model: ${model?.name ?? workload.modelId}. Estimated savings are based on the configured optimization assumptions.`,
        };
      });

      const report = {
        version: 1 as const,
        currency: "USD" as const,
        generatedAt: new Date().toISOString(),

        totals: {
          workloadCount: results.workloadCount,
          baselineCost: Math.max(0, results.baselineCost),
          optimizedCost: Math.max(0, results.optimizedCost),
          monthlySavings: results.monthlySavings,
          annualSavings: results.annualSavings,
          savingsPercentage: Math.min(
            100,
            Math.max(0, results.savingsPercentage)
          ),
        },

        levers: {
          downgrade: Math.max(0, results.downgradeSavings),
          caching: Math.max(0, results.cachingSavings),
          batch: Math.max(0, results.batchSavings),
          routing: Math.max(0, results.routingSavings),
          committedCapacity: Math.max(
            0,
            results.committedCapacitySavings
          ),
        },

        workloads: workloadReports,
      };

      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ report }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Could not save your report."
        );
      }

      if (!data.reportUrl) {
        throw new Error("The server did not return a report URL.");
      }

      if (!data.reportId) {
        throw new Error("The server did not return a report ID.");
      }

      setReportId(data.reportId);
      setReportUrl(data.reportUrl);
    } catch (error) {
      setReportError(
        error instanceof Error
          ? error.message
          : "Something went wrong while saving your report."
      );
    } finally {
      setSavingReport(false);
    }
  }

  async function copyReportLink() {
    try {
      await navigator.clipboard.writeText(reportUrl);
      setCopied(true);
      setReportError("");
    } catch {
      setReportError(
        "Could not copy the link. Please copy it manually."
      );
    }
  }

  return (
    <div className="mt-12 space-y-6" id="results">
      <div>
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-blue-400">
          Your results
        </p>

        <h2 className="text-3xl font-bold">
          Your AI spending, optimized.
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
          value={formatCurrency(savings)}
          highlight
          subtitle={`${results.savingsPercentage.toFixed(1)}% reduction`}
        />
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-600/20 to-indigo-600/5 p-6">
        <div className="relative z-10">
          <p className="text-sm font-medium text-blue-300">
            Potential annual savings
          </p>

          <p className="mt-2 text-4xl font-bold text-white md:text-5xl">
            {formatCurrency(annualSavings)}
          </p>

          <p className="mt-3 text-sm text-gray-400">
            Based on the estimated monthly usage and current pricing assumptions.
          </p>
        </div>
      </div>

      {/* SAVE AND SHARE REPORT */}
      <div className="rounded-2xl border border-blue-500/30 bg-[#111113] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold">
              Save and share your analysis
            </h3>

            <p className="mt-2 text-sm text-gray-400">
              Create a public link to your cost analysis.
              Your contact information will not appear in the report.
            </p>
          </div>

          <button
            type="button"
            onClick={saveAndShareReport}
            disabled={savingReport}
            className="shrink-0 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingReport ? "Saving report..." : "Save & Share Report →"}
          </button>
        </div>

        {reportError && (
          <p className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
            {reportError}
          </p>
        )}

        {reportUrl && (
          <div className="mt-5 rounded-xl border border-green-500/20 bg-green-500/5 p-4">
            <p className="text-sm font-semibold text-green-400">
              Your report is ready!
            </p>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <input
                readOnly
                value={reportUrl}
                aria-label="Public report URL"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-3 py-3 text-sm text-gray-300"
              />

              <button
                type="button"
                onClick={copyReportLink}
                className="rounded-lg bg-white/10 px-5 py-3 text-sm font-semibold hover:bg-white/20"
              >
                {copied ? "Copied!" : "Copy link"}
              </button>
            </div>

            <a
              href={reportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block text-sm font-medium text-blue-400 hover:text-blue-300"
            >
              Open public report →
            </a>
          </div>
        )}
      </div>

      <SavingsContribution
        levers={levers}
        totalSavings={savings}
      />

      <div className="rounded-2xl border border-white/10 bg-[#111113] p-6">
        <div className="mb-6">
          <h3 className="text-xl font-semibold">
            Workload breakdown
          </h3>

          <p className="mt-1 text-sm text-gray-500">
            See how each workload contributes to your potential savings.
          </p>
        </div>

        <div className="space-y-6">
          {results.workloadBreakdowns.map((item, index) => {
            const workload = workloads.find(
              (entry) => entry.id === item.workloadId
            );

            if (!workload) return null;

            const currentModel = MODEL_CATALOGUE.find(
              (model) => model.id === workload.modelId
            );

            return (
              <div
                key={item.workloadId}
                className="border-b border-white/10 pb-6 last:border-0 last:pb-0"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-semibold">
                      Workload {index + 1}
                    </h4>

                    <p className="mt-1 text-xs text-gray-500">
                      {currentModel?.name ?? workload.modelId}
                      {" · "}
                      {workload.provider}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-semibold text-blue-400">
                      {formatCurrency(item.breakdown.totalSavings)}
                    </p>

                    <p className="text-xs text-gray-500">
                      potential monthly savings
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-white/5 p-4">
                    <p className="text-xs text-gray-500">
                      Current monthly cost
                    </p>

                    <p className="mt-2 text-lg font-semibold">
                      {formatCurrency(item.breakdown.baselineCost)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/5 p-4">
                    <p className="text-xs text-gray-500">
                      Optimized monthly cost
                    </p>

                    <p className="mt-2 text-lg font-semibold text-green-400">
                      {formatCurrency(item.breakdown.optimizedCost)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <SavingLine
                    label="Model downgrade"
                    value={item.breakdown.downgradeSavings}
                  />

                  <SavingLine
                    label="Smart routing"
                    value={item.breakdown.routingSavings}
                  />

                  <SavingLine
                    label="Prompt caching"
                    value={item.breakdown.cachingSavings}
                  />

                  <SavingLine
                    label="Batch processing"
                    value={item.breakdown.batchSavings}
                  />

                  <SavingLine
                    label="Committed capacity"
                    value={item.breakdown.committedCapacitySavings}
                  />
                </div>

                <ModelAlternatives workload={workload} />
              </div>
            );
          })}
        </div>
      </div>

      {savings > 1000 ? (
        <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-6 md:p-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-300">
            High savings opportunity
          </p>

          <h3 className="mt-3 text-2xl font-bold">
            You could save over $1,000 every month.
          </h3>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-300">
            Meterline helps teams optimize LLM infrastructure and
            explore committed-use API capacity. Discuss whether
            these estimated savings can translate into a practical
            deployment plan.
          </p>

          {contactUrl ? (
            <a
              href={contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Talk to Meterline →
            </a>
          ) : (
            <p className="mt-5 text-xs text-blue-200">
              Contact link not configured yet. Set
              NEXT_PUBLIC_METERLINE_CONTACT_URL in your environment.
            </p>
          )}
        </div>
      ) : savings >= 0 && savings < 50 ? (
        <PriceDropAlert
          baselineCost={results.baselineCost}
          monthlySavings={savings}
          workloadCount={results.workloadCount}
        />
      ) : savings < 0 ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6">
          <h3 className="text-lg font-semibold text-amber-300">
            No cost reduction identified.
          </h3>

          <p className="mt-2 text-sm leading-6 text-gray-300">
            Under the current workload constraints and pricing
            assumptions, the proposed optimizations do not reduce
            your estimated spend. Keep your existing setup until
            a better option is available.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#111113] p-6">
          <h3 className="text-lg font-semibold">
            There may be room to optimize further.
          </h3>

          <p className="mt-2 text-sm leading-6 text-gray-400">
            Review the model alternatives and savings breakdown
            above. Validate quality and operational requirements
            before switching providers or models.
          </p>
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
        <h3 className="text-sm font-semibold text-gray-300">
          Important assumptions
        </h3>

        <p className="mt-2 text-xs leading-6 text-gray-500">
          Estimates use the configured pricing catalogue and
          optimization assumptions. Model quality, provider
          eligibility, caching behavior, batch availability,
          and committed-capacity terms must be verified before
          treating savings as guaranteed. Alternative model costs
          are comparisons, not guaranteed production recommendations.
        </p>
      </div>

      <LeadCapture reportId={reportId || undefined} />
    </div>
  );
}

function SavingsContribution({
  levers,
  totalSavings,
}: {
  levers: { name: string; value: number }[];
  totalSavings: number;
}) {
  const positiveSavings = levers.reduce(
    (sum, lever) => sum + Math.max(0, lever.value),
    0
  );

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111113] p-6">
      <div className="mb-6">
        <h3 className="text-xl font-semibold">
          Where your savings come from
        </h3>

        <p className="mt-1 text-sm text-gray-500">
          Estimated monthly contribution from each optimization lever.
        </p>
      </div>

      {positiveSavings <= 0 ? (
        <p className="text-sm text-gray-400">
          No positive savings contributions were identified.
        </p>
      ) : (
        <div className="space-y-5">
          {levers.map((lever) => {
            const contribution = Math.max(0, lever.value);
            const percentage =
              (contribution / positiveSavings) * 100;

            return (
              <div key={lever.name}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-gray-300">
                    {lever.name}
                  </span>

                  <div className="text-right">
                    <span className="text-sm font-semibold">
                      {formatCurrency(lever.value)}
                    </span>

                    <span className="ml-2 text-xs text-gray-500">
                      {percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="h-3 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-500"
                    style={{
                      width: `${Math.min(100, percentage)}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-6 border-t border-white/10 pt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-400">
            Total estimated monthly savings
          </span>

          <span className="text-lg font-bold text-blue-400">
            {formatCurrency(totalSavings)}
          </span>
        </div>
      </div>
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
    <div className="flex justify-between gap-4 text-xs">
      <span className="text-gray-400">{label}</span>
      <span className="text-gray-200">
        {formatCurrency(value)}
      </span>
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
    <div className="mt-6">
      <h4 className="mb-3 text-sm font-semibold text-gray-300">
        Cheaper model alternatives
      </h4>

      {alternatives.length === 0 ? (
        <p className="text-xs leading-5 text-gray-500">
          No cheaper eligible alternatives found under the
          current quality policy.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {alternatives.map((model, index) => (
            <div
              key={`${model.provider}-${model.name}`}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-gray-500">
                  Option {index + 1}
                </span>

                <span className="rounded-full bg-blue-500/10 px-2 py-1 text-[10px] text-blue-300">
                  {model.qualityTier}
                </span>
              </div>

              <p className="mt-3 text-sm font-semibold text-gray-200">
                {model.name}
              </p>

              <p className="mt-1 text-xs capitalize text-gray-500">
                {model.provider}
              </p>

              <p className="mt-4 text-lg font-bold">
                {formatCurrency(model.cost)}
                <span className="text-xs font-normal text-gray-500">
                  /mo
                </span>
              </p>

              <p className="mt-2 text-xs font-medium text-green-400">
                Save {formatCurrency(model.savings)}/mo
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PriceDropAlert({
  baselineCost,
  monthlySavings,
  workloadCount,
}: {
  baselineCost: number;
  monthlySavings: number;
  workloadCount: number;
}) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          baselineCost,
          monthlySavings,
          workloadCount,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not save your alert.");
      }

      setMessage(data.message || "You're signed up for price-drop alerts.");
      setEmail("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#111113] p-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-green-400">
        Already fairly optimized
      </p>
      <h3 className="mt-2 text-xl font-semibold">
        Your current setup is already relatively efficient.
      </h3>
      <p className="mt-2 text-sm leading-6 text-gray-400">
        We found less than $50 in estimated monthly savings. Avoid unnecessary
        migrations for marginal reductions. Get an email when model pricing
        changes could make a better option worthwhile.
      </p>

      <form onSubmit={subscribe} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="price-alert-email">
          Email address
        </label>
        <input
          id="price-alert-email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
        />
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Signing up..." : "Get price-drop alerts →"}
        </button>
      </form>

      {message && (
        <p role="status" className="mt-3 text-sm text-green-400">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-gray-500">
        We&apos;ll only use your email for Meterwise pricing alerts. You can opt out
        from future emails.
      </p>
    </section>
  );
}
