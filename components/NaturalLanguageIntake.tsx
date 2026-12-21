
"use client";

import { useState } from "react";
import type { Workload } from "../lib/pricing/types";
import { MODEL_CATALOGUE } from "../lib/pricing/catalogue";

type IntakeResponse = {
  workloads: Workload[];
  inferredFields: string[][];
};

const TASK_TYPES: { value: Workload["taskType"]; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "classification", label: "Classification" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code generation" },
  { value: "rag", label: "RAG" },
  { value: "agentic", label: "Agentic" },
];

const QUALITY_OPTIONS: {
  value: Workload["qualityRequirement"];
  label: string;
}[] = [
  { value: "frontier_required", label: "Frontier required" },
  { value: "good_enough", label: "Good enough" },
  { value: "cheapest_possible", label: "Cheapest possible" },
];

const inputClass =
  "mt-2 w-full rounded-lg border border-white/10 bg-[#18181b] px-3 py-3 text-sm text-white outline-none focus:border-blue-500";

const labelClass = "text-sm font-medium text-gray-300";

const FIELD_LABELS: Record<string, string> = {
  modelId: "Model",
  requestsPerMonth: "Monthly requests",
  avgInputTokens: "Input tokens per request",
  avgOutputTokens: "Output tokens per request",
  taskType: "Task type",
  qualityRequirement: "Quality requirement",
  repeatedPrefixPercentage: "Repeated prompt prefix",
  delayablePercentage: "Delayable requests",
};

export default function NaturalLanguageIntake({
  onImport,
}: {
  onImport: (workloads: Workload[]) => void;
}) {
  const [description, setDescription] = useState("");
  const [preview, setPreview] = useState<IntakeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function extractWorkloads() {
    setError("");
    setPreview(null);

    if (description.trim().length < 10) {
      setError("Describe your workload in at least 10 characters.");
      return;
    }

    if (description.length > 4000) {
      setError("Keep your description under 4000 characters.");
      return;
    }

    setLoading(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: description.trim() }),
        signal: controller.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not extract workloads.");
      }

      if (
        !Array.isArray(data.workloads) ||
        data.workloads.length === 0 ||
        !Array.isArray(data.inferredFields) ||
        data.workloads.length !== data.inferredFields.length
      ) {
        throw new Error("The AI returned an invalid workload response.");
      }

      const validWorkloads: Workload[] = data.workloads.map(
        (workload: Workload) => {
          const model = MODEL_CATALOGUE.find(
            (item) => item.id === workload.modelId
          );

          if (!model || !model.supportedTasks.includes(workload.taskType)) {
            throw new Error(
              "The AI selected an unsupported model or task. Please try again or use the manual form."
            );
          }

          return {
            ...workload,
            provider: model.provider,
          };
        }
      );

      setPreview({
        workloads: validWorkloads,
        inferredFields: data.inferredFields,
      });
    } catch (err) {
      setError(
        err instanceof Error && err.name === "AbortError"
          ? "Request timed out. Please use the manual form."
          : err instanceof Error
            ? err.message
            : "AI intake failed."
      );
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }

  function updatePreview(
    index: number,
    field: keyof Workload,
    value: string | number
  ) {
    if (!preview) return;

    const updated = [...preview.workloads];
    const workload = { ...updated[index] };

    if (field === "modelId" && typeof value === "string") {
      const model = MODEL_CATALOGUE.find((item) => item.id === value);

      if (!model) return;

      workload.modelId = model.id;
      workload.provider = model.provider;
    } else if (field === "taskType") {
      workload.taskType = value as Workload["taskType"];
    } else if (field === "qualityRequirement") {
      workload.qualityRequirement =
        value as Workload["qualityRequirement"];
    } else if (typeof value === "number") {
      if (field === "requestsPerMonth") workload.requestsPerMonth = value;
      if (field === "avgInputTokens") workload.avgInputTokens = value;
      if (field === "avgOutputTokens") workload.avgOutputTokens = value;
      if (field === "repeatedPrefixPercentage")
        workload.repeatedPrefixPercentage = value;
      if (field === "delayablePercentage")
        workload.delayablePercentage = value;
    }

    updated[index] = workload;

    setPreview({ ...preview, workloads: updated });
  }

  function useExtractedWorkloads() {
    if (!preview) return;

    for (const workload of preview.workloads) {
      const model = MODEL_CATALOGUE.find(
        (item) => item.id === workload.modelId
      );

      if (!model || !model.supportedTasks.includes(workload.taskType)) {
        setError("Please select a model that supports the chosen task.");
        return;
      }

      if (
        !Number.isInteger(workload.requestsPerMonth) ||
        workload.requestsPerMonth <= 0 ||
        !Number.isFinite(workload.avgInputTokens) ||
        workload.avgInputTokens < 0 ||
        !Number.isFinite(workload.avgOutputTokens) ||
        workload.avgOutputTokens < 0 ||
        !Number.isFinite(workload.repeatedPrefixPercentage) ||
        workload.repeatedPrefixPercentage < 0 ||
        workload.repeatedPrefixPercentage > 100 ||
        !Number.isFinite(workload.delayablePercentage) ||
        workload.delayablePercentage < 0 ||
        workload.delayablePercentage > 100
      ) {
        setError("Please correct the invalid workload values before importing.");
        return;
      }
    }

    onImport(
      preview.workloads.map((workload, index) => ({
        ...workload,
        id: `ai-workload-${Date.now()}-${index}`,
      }))
    );

    setPreview(null);
    setDescription("");
    setError("");
  }

  function inferredBadge(index: number, field: string) {
    if (!preview?.inferredFields[index]?.includes(field)) return null;

    return (
      <span className="ml-2 inline-block rounded bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-300">
        Inferred
      </span>
    );
  }

  return (
    <div className="mb-8 rounded-2xl border border-blue-500/25 bg-blue-500/[0.06] p-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-blue-400">
        AI workload intake
      </p>

      <h3 className="mt-2 text-xl font-semibold">
        Describe your usage. We’ll structure it.
      </h3>

      <p className="mt-2 text-sm leading-relaxed text-gray-400">
        Explain which models you use, how often you call them,
        and what your application does. Review and edit the
        extracted values before calculating costs.
      </p>

      <textarea
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        maxLength={4000}
        rows={5}
        placeholder="Example: We run a customer support chatbot using GPT-6.3 Astra. It handles 200,000 requests per month, with 1,500 input tokens and 300 output tokens per request. Around 60% of the prompt is repeated, and 20% of requests can be processed asynchronously."
        className="mt-4 w-full resize-y rounded-xl border border-white/10 bg-[#111113] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-blue-500"
      />

      <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
        <span>Do not include API keys or sensitive customer data.</span>
        <span>{description.length}/4000</span>
      </div>

      <button
        type="button"
        onClick={extractWorkloads}
        disabled={loading}
        className="mt-4 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500 disabled:opacity-50"
      >
        {loading ? "Extracting workloads..." : "Extract workloads →"}
      </button>

      {error && (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          {error}
          <p className="mt-1 text-xs text-amber-200/70">
            You can still use the manual workload form below.
          </p>
        </div>
      )}

      {preview && (
        <div className="mt-6 border-t border-white/10 pt-5">
          <h4 className="font-semibold">Review and edit extracted workloads</h4>

          <p className="mt-1 text-sm text-gray-400">
            Change any value before importing. Fields marked Inferred
            were estimated by AI and should be verified.
          </p>

          <div className="mt-4 space-y-5">
            {preview.workloads.map((workload, index) => (
              <div
                key={workload.id || index}
                className="rounded-xl border border-white/10 bg-[#111113] p-4"
              >
                <h5 className="mb-4 font-semibold">
                  Workload {index + 1}
                </h5>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>
                      {FIELD_LABELS.modelId}
                      {inferredBadge(index, "modelId")}
                    </label>
                    <select
                      className={inputClass}
                      value={workload.modelId}
                      onChange={(event) =>
                        updatePreview(index, "modelId", event.target.value)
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
                      {FIELD_LABELS.taskType}
                      {inferredBadge(index, "taskType")}
                    </label>
                    <select
                      className={inputClass}
                      value={workload.taskType}
                      onChange={(event) =>
                        updatePreview(index, "taskType", event.target.value)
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
                      {FIELD_LABELS.requestsPerMonth}
                      {inferredBadge(index, "requestsPerMonth")}
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className={inputClass}
                      value={workload.requestsPerMonth}
                      onChange={(event) =>
                        updatePreview(
                          index,
                          "requestsPerMonth",
                          Number(event.target.value)
                        )
                      }
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      {FIELD_LABELS.avgInputTokens}
                      {inferredBadge(index, "avgInputTokens")}
                    </label>
                    <input
                      type="number"
                      min="0"
                      className={inputClass}
                      value={workload.avgInputTokens}
                      onChange={(event) =>
                        updatePreview(
                          index,
                          "avgInputTokens",
                          Number(event.target.value)
                        )
                      }
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      {FIELD_LABELS.avgOutputTokens}
                      {inferredBadge(index, "avgOutputTokens")}
                    </label>
                    <input
                      type="number"
                      min="0"
                      className={inputClass}
                      value={workload.avgOutputTokens}
                      onChange={(event) =>
                        updatePreview(
                          index,
                          "avgOutputTokens",
                          Number(event.target.value)
                        )
                      }
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      {FIELD_LABELS.qualityRequirement}
                      {inferredBadge(index, "qualityRequirement")}
                    </label>
                    <select
                      className={inputClass}
                      value={workload.qualityRequirement}
                      onChange={(event) =>
                        updatePreview(
                          index,
                          "qualityRequirement",
                          event.target.value
                        )
                      }
                    >
                      {QUALITY_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>
                      Repeated prompt prefix: {workload.repeatedPrefixPercentage}%
                      {inferredBadge(index, "repeatedPrefixPercentage")}
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      className="mt-4 w-full accent-blue-500"
                      value={workload.repeatedPrefixPercentage}
                      onChange={(event) =>
                        updatePreview(
                          index,
                          "repeatedPrefixPercentage",
                          Number(event.target.value)
                        )
                      }
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Delayable requests: {workload.delayablePercentage}%
                      {inferredBadge(index, "delayablePercentage")}
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      className="mt-4 w-full accent-blue-500"
                      value={workload.delayablePercentage}
                      onChange={(event) =>
                        updatePreview(
                          index,
                          "delayablePercentage",
                          Number(event.target.value)
                        )
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={useExtractedWorkloads}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500"
          >
            Confirm and import workloads →
          </button>
        </div>
      )}
    </div>
  );
}
