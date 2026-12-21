
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { MODEL_CATALOGUE } from "@/lib/pricing/catalogue";
import type { Workload } from "@/lib/pricing/types";

// --------------------------------------------------
// Configuration
// --------------------------------------------------

const MAX_INPUT_LENGTH = 4000;
const MAX_WORKLOADS = 10;
const MAX_OUTPUT_TOKENS = 1800;

const DAILY_BUDGET_USD = Number(
  process.env.AI_DAILY_BUDGET_USD ?? "5"
);

const RATE_LIMIT_REQUESTS = 10;
const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;
const BUDGET_WINDOW_SECONDS = 60 * 60 * 24;

const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code_generation",
  "rag",
  "agentic",
] as const;

const QUALITY_REQUIREMENTS = [
  "frontier_required",
  "good_enough",
  "cheapest_possible",
] as const;

const INFERRED_FIELDS = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixPercentage",
  "delayablePercentage",
] as const;

// --------------------------------------------------
// Zod schemas
// --------------------------------------------------

const requestSchema = z.object({
  description: z.string().trim().min(10).max(MAX_INPUT_LENGTH),
});

const extractedWorkloadSchema = z.object({
  modelId: z.string().min(1),
  requestsPerMonth: z.number().int().min(0).max(1_000_000_000_000),
  avgInputTokens: z.number().int().min(0).max(10_000_000),
  avgOutputTokens: z.number().int().min(0).max(10_000_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPercentage: z.number().min(0).max(100),
  delayablePercentage: z.number().min(0).max(100),
});

const aiResponseSchema = z.object({
  workloads: z.array(extractedWorkloadSchema).min(1).max(MAX_WORKLOADS),
  inferredFields: z
    .array(z.array(z.enum(INFERRED_FIELDS)))
    .optional(),
});

// --------------------------------------------------
// Redis helpers
// --------------------------------------------------

async function redisCommand(
  command: (string | number)[]
): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error("Redis credentials are missing.");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Redis returned HTTP ${response.status}.`);
  }

  const data = await response.json();

  if (data.error) {
    throw new Error("Redis command failed.");
  }

  return data.result;
}

async function checkRateLimit(ip: string): Promise<boolean> {
  const script = `
    local count = redis.call("INCR", KEYS[1])

    if count == 1 then
      redis.call("EXPIRE", KEYS[1], ARGV[1])
    end

    return count
  `;

  const result = await redisCommand([
    "EVAL",
    script,
    "1",
    `meterwise:rate:${ip}`,
    String(RATE_LIMIT_WINDOW_SECONDS),
  ]);

  return Number(result) <= RATE_LIMIT_REQUESTS;
}

async function reserveDailyBudget(
  estimatedCost: number
): Promise<boolean> {
  const date = new Date().toISOString().slice(0, 10);
  const key = `meterwise:ai-budget:${date}`;

  const script = `
    local current = tonumber(redis.call("GET", KEYS[1]) or "0")
    local requested = tonumber(ARGV[1])
    local budget = tonumber(ARGV[2])

    if current + requested > budget then
      return 0
    end

    redis.call(
      "SET",
      KEYS[1],
      tostring(current + requested),
      "EX",
      tonumber(ARGV[3])
    )

    return 1
  `;

  const result = await redisCommand([
    "EVAL",
    script,
    "1",
    key,
    String(estimatedCost),
    String(DAILY_BUDGET_USD),
    String(BUDGET_WINDOW_SECONDS),
  ]);

  return Number(result) === 1;
}

// --------------------------------------------------
// Prompt construction
// --------------------------------------------------

function buildPrompt(description: string): string {
  const availableModels = MODEL_CATALOGUE.map((model) => ({
    id: model.id,
    name: model.name,
    provider: model.provider,
    supportedTasks: model.supportedTasks,
  }));

  return `
You are the workload extraction assistant for Meterwise.

Convert the user's description into structured AI API workloads.

AVAILABLE MODELS:
${JSON.stringify(availableModels)}

VALID TASK TYPES:
${TASK_TYPES.join(", ")}

VALID QUALITY REQUIREMENTS:
${QUALITY_REQUIREMENTS.join(", ")}

RULES:

1. Only select model IDs from AVAILABLE MODELS.
2. Never invent model IDs.
3. Use exact model IDs.
4. Extract monthly request volume.
5. Extract average input and output tokens per request.
6. Extract task type.
7. Extract repeated prompt percentage.
8. Extract delayable request percentage.
9. Use defaults only when information is missing.
10. Mark every defaulted or inferred field in inferredFields.
11. Never pretend an inferred value was explicitly supplied.
12. Return between 1 and ${MAX_WORKLOADS} workloads.
13. Percentages must be between 0 and 100.
14. Use these defaults when necessary:
    requestsPerMonth: 10000
    avgInputTokens: 1000
    avgOutputTokens: 500
    taskType: chat
    qualityRequirement: good_enough
    repeatedPrefixPercentage: 0
    delayablePercentage: 0

Return ONLY a JSON object in this structure:

{
  "workloads": [
    {
      "modelId": "exact-model-id",
      "requestsPerMonth": 10000,
      "avgInputTokens": 1000,
      "avgOutputTokens": 500,
      "taskType": "chat",
      "qualityRequirement": "good_enough",
      "repeatedPrefixPercentage": 0,
      "delayablePercentage": 0
    }
  ],
  "inferredFields": [
    ["requestsPerMonth", "avgInputTokens"]
  ]
}

USER DESCRIPTION:
${description}
`;
}

// --------------------------------------------------
// Extract text from Responses API output
// --------------------------------------------------

function extractOutputText(data: unknown): string | null {
  if (!data || typeof data !== "object") {
    return null;
  }

  const response = data as {
    output_text?: unknown;
    output?: Array<{
      content?: Array<{
        type?: string;
        text?: string;
      }>;
    }>;
  };

  if (typeof response.output_text === "string") {
    return response.output_text;
  }

  const pieces: string[] = [];

  for (const item of response.output ?? []) {
    for (const content of item.content ?? []) {
      if (
        content.type === "output_text" &&
        typeof content.text === "string"
      ) {
        pieces.push(content.text);
      }
    }
  }

  return pieces.length > 0 ? pieces.join("\n") : null;
}

// --------------------------------------------------
// Cost estimation for daily budget
// --------------------------------------------------

function estimateMaximumCost(prompt: string): number {
  const inputPrice = Number(
    process.env.AI_INPUT_PRICE_PER_MILLION
  );

  const outputPrice = Number(
    process.env.AI_OUTPUT_PRICE_PER_MILLION
  );

  if (
    !Number.isFinite(inputPrice) ||
    !Number.isFinite(outputPrice) ||
    inputPrice < 0 ||
    outputPrice < 0
  ) {
    throw new Error("AI pricing environment variables are invalid.");
  }

  // Conservative approximation of tokens.
  const estimatedInputTokens = Math.ceil(prompt.length / 3);

  const estimatedCost =
    (estimatedInputTokens / 1_000_000) * inputPrice +
    (MAX_OUTPUT_TOKENS / 1_000_000) * outputPrice;

  return estimatedCost * 1.5;
}

// --------------------------------------------------
// POST handler
// --------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    // 1. Validate request body.

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsedRequest = requestSchema.safeParse(body);

    if (!parsedRequest.success) {
      return NextResponse.json(
        {
          error:
            "Please enter a description between 10 and 4000 characters.",
        },
        { status: 400 }
      );
    }

    const description = parsedRequest.data.description;

    // 2. Check environment configuration.

    const apiKey = process.env.AI_API_KEY;
    const baseUrl = process.env.AI_BASE_URL;
    const model = process.env.AI_MODEL;

    if (!apiKey || !baseUrl || !model) {
      return NextResponse.json(
        {
          error:
            "AI is not configured. Check AI_API_KEY, AI_BASE_URL and AI_MODEL in .env.local.",
        },
        { status: 503 }
      );
    }

    if (
      !Number.isFinite(DAILY_BUDGET_USD) ||
      DAILY_BUDGET_USD <= 0
    ) {
      return NextResponse.json(
        { error: "AI daily budget configuration is invalid." },
        { status: 503 }
      );
    }

    // 3. Identify visitor IP.

    const ip =
      request.headers.get("x-real-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";

    // 4. Rate limiting.

    const allowed = await checkRateLimit(ip);

    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "Too many AI intake requests. Please try again later.",
        },
        { status: 429 }
      );
    }

    // 5. Build prompt and reserve daily spend.

    const prompt = buildPrompt(description);
    const estimatedCost = estimateMaximumCost(prompt);

    const budgetAvailable = await reserveDailyBudget(estimatedCost);

    if (!budgetAvailable) {
      return NextResponse.json(
        {
          error:
            "The daily AI budget has been reached. Please use manual entry.",
        },
        { status: 429 }
      );
    }

    // 6. Call OpenAI Responses API.

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      25_000
    );

    let providerResponse: Response;
    let providerText: string;

    try {
      providerResponse = await fetch(
        `${baseUrl.replace(/\/+$/, "")}/responses`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            instructions:
              "You extract workloads. Return only a valid JSON object. Do not include markdown fences or explanations.",
            input: prompt,
            max_output_tokens: MAX_OUTPUT_TOKENS,
            text: {
              format: {
                type: "json_object",
              },
            },
          }),
          signal: controller.signal,
          cache: "no-store",
        }
      );

      providerText = await providerResponse.text();
    } finally {
      clearTimeout(timeout);
    }

    // 7. Handle provider errors with useful diagnostics.

    if (!providerResponse.ok) {
      let providerMessage = providerText;

      try {
        const errorData = JSON.parse(providerText);
        providerMessage =
          errorData?.error?.message ??
          errorData?.message ??
          providerText;
      } catch {
        // Keep the original response text.
      }

      console.error("AI provider error:", {
        status: providerResponse.status,
        message: providerMessage.slice(0, 1000),
      });

      return NextResponse.json(
        {
          error: "The AI provider rejected the request.",
          details: providerMessage.slice(0, 500),
          providerStatus: providerResponse.status,
        },
        { status: 502 }
      );
    }

    // 8. Parse provider response.

    let providerData: unknown;

    try {
      providerData = JSON.parse(providerText);
    } catch {
      return NextResponse.json(
        {
          error: "The AI provider returned an invalid response.",
        },
        { status: 502 }
      );
    }

    const content = extractOutputText(providerData);

    if (!content) {
      console.error("AI response contained no output text:", providerData);

      return NextResponse.json(
        {
          error:
            "The AI provider returned no usable text. Check the server terminal.",
        },
        { status: 502 }
      );
    }

    // 9. Parse and validate generated JSON.

    let extractedData: unknown;

    try {
      extractedData = JSON.parse(content);
    } catch {
      console.error("AI returned invalid JSON:", content.slice(0, 1000));

      return NextResponse.json(
        {
          error:
            "The AI response was not valid JSON. Please try again or use manual entry.",
        },
        { status: 502 }
      );
    }

    const parsedAI = aiResponseSchema.safeParse(extractedData);

    if (!parsedAI.success) {
      console.error(
        "AI response schema validation failed:",
        parsedAI.error.issues
      );

      return NextResponse.json(
        {
          error:
            "The AI response did not match the required workload format.",
          details: parsedAI.error.issues,
        },
        { status: 502 }
      );
    }

    // 10. Validate models and build trusted workloads.

    const workloads: Workload[] = [];

    for (const item of parsedAI.data.workloads) {
      const selectedModel = MODEL_CATALOGUE.find(
        (candidate) => candidate.id === item.modelId
      );

      if (!selectedModel) {
        return NextResponse.json(
          {
            error: `Unknown model returned by AI: ${item.modelId}`,
          },
          { status: 422 }
        );
      }

      if (!selectedModel.supportedTasks.includes(item.taskType)) {
        return NextResponse.json(
          {
            error: `${selectedModel.name} does not support ${item.taskType}.`,
          },
          { status: 422 }
        );
      }

      workloads.push({
        id: `intake-${crypto.randomUUID()}`,
        provider: selectedModel.provider,
        modelId: selectedModel.id,
        requestsPerMonth: item.requestsPerMonth,
        avgInputTokens: item.avgInputTokens,
        avgOutputTokens: item.avgOutputTokens,
        taskType: item.taskType,
        qualityRequirement: item.qualityRequirement,
        repeatedPrefixPercentage: item.repeatedPrefixPercentage,
        delayablePercentage: item.delayablePercentage,
      });
    }

    // 11. Return validated result.

    const inferredFields = parsedAI.data.workloads.map(
      (_, index) =>
        parsedAI.data.inferredFields?.[index] ?? []
    );

    return NextResponse.json({
      workloads,
      inferredFields,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        {
          error:
            "The AI request timed out. Please try again or use manual entry.",
        },
        { status: 504 }
      );
    }

    console.error("Meterwise intake route error:", error);

    return NextResponse.json(
      {
        error:
          "Something went wrong while processing your request. Check the server terminal.",
      },
      { status: 500 }
    );
  }
}
