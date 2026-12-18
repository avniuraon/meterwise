
# Model Quality Tiers

Last updated: December 18, 2026

## Purpose

Meterwise uses quality tiers to narrow down potential model alternatives
during cost optimization.

These tiers are provisional routing categories. They are not based on
a common benchmark, and they do not guarantee equivalent output quality.

Users should validate recommendations against their own workloads
before switching production models.

## Tier definitions

| Tier | Description | Intended use |
|---|---|---|
| Frontier | Models provisionally categorized for demanding workloads | Complex reasoning, advanced coding, agentic workflows |
| Mid | Models provisionally categorized for general-purpose workloads | Chat, summarization, classification, RAG |
| Small | Models provisionally categorized for lightweight workloads | Simple classification, short summaries, basic chat |

## Current catalogue classification

### OpenAI

| Model | Tier |
|---|---|
| GPT-6.3 Astra | Frontier |
| GPT-6.2 Sol | Mid |
| GPT-6.1 Terra | Mid |
| GPT-6 Luna | Small |

### Anthropic

| Model | Tier |
|---|---|
| Claude Fable 5.2 | Frontier |
| Claude Opus 5.5 | Frontier |
| Claude Sonnet 5.5 | Mid |

### Mistral

| Model | Tier |
|---|---|
| Mistral Large 4 | Frontier |
| Mistral Small 4 | Mid |
| Ministral 3 3B | Small |

### Groq

| Model | Tier |
|---|---|
| GPT-OSS 120B | Frontier |
| GPT-OSS 20B | Mid |

## Routing policy

Meterwise currently applies these rules:

- `frontier_required`: only Frontier models are eligible.
- `good_enough`: Frontier and Mid models are eligible.
- `cheapest_possible`: all tiers are eligible.

Candidates must also support the requested task according to the
catalogue's `supportedTasks` field.

The optimizer compares estimated token costs and selects a cheaper
eligible alternative.

## Important limitations

1. Tier assignments are provisional and manually maintained.
2. Models within the same tier may have substantially different capabilities.
3. Task support labels are routing assumptions, not guarantees.
4. Model performance depends on prompts, context, evaluation criteria
   and application requirements.
5. Meterwise does not currently run benchmark evaluations to validate
   model equivalence.

## Future improvements

- Add benchmark-backed model comparisons.
- Introduce task-specific quality evaluations.
- Allow users to define minimum quality thresholds.
- Collect feedback on recommended model replacements.
- Re-evaluate tier assignments as new models become available.
