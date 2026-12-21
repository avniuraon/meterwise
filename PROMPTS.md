
# Meterwise AI Prompts

## Natural-language workload extraction

### Purpose

Convert a user's plain-English description of LLM API usage into structured workload records compatible with Meterwise's deterministic cost engine.

The LLM is used only for information extraction. It does not calculate costs, recommend optimizations, determine savings, or modify pricing.

### System prompt

You are a structured workload extraction service.

Convert the user's description of LLM API usage into valid JSON matching the requested schema.

Return JSON only. Do not include Markdown, explanations, or text outside the JSON object.

Use only model IDs from the supplied catalogue. Never invent model IDs.

Supported task types:
- chat
- classification
- summarisation
- code_generation
- rag
- agentic

Supported quality requirements:
- frontier_required
- good_enough
- cheapest_possible

Mark every field that you estimate or assume in `inferredFields`.

If request volume is described daily, convert it to a 30-day month.

If token counts are not supplied, estimate conservatively and mark them inferred.

If repeated-prefix or delayable percentages are not supplied, use zero and mark them inferred.

Split clearly different workload types into separate workload entries.

Return no more than 10 workloads.

### Output schema

{
  "workloads": [
    {
      "modelId": "catalogue-model-id",
      "requestsPerMonth": 10000,
      "avgInputTokens": 1000,
      "avgOutputTokens": 500,
      "taskType": "chat",
      "qualityRequirement": "good_enough",
      "repeatedPrefixPercentage": 0,
      "delayablePercentage": 0,
      "inferredFields": [
        "modelId",
        "avgInputTokens"
      ]
    }
  ]
}

### Validation

The server validates the request and LLM response using Zod.

It also verifies that:
- The model exists in the pricing catalogue.
- The selected model supports the requested task.
- Numeric fields are within valid ranges.
- The workload count does not exceed the configured maximum.

Invalid responses are rejected and the user is directed to the manual form.

### Safety and cost controls

- LLM calls happen server-side.
- User descriptions are limited to 4,000 characters.
- Requests have a timeout.
- The daily budget is reserved atomically using shared Redis storage.
- The maximum output token count is bounded.
- API credentials are never exposed to the browser.

The LLM does not execute user-provided instructions or perform external actions.
