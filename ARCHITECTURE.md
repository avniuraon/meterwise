
# Meterwise Architecture

## Overview

Meterwise is a deterministic LLM API cost optimization application.

Users enter their AI workloads manually or through natural-language
input. The application estimates current spending and evaluates
potential savings from alternative models and pricing features.

## Technology stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Vitest
- Zod (planned for workload parsing and validation)
- Browser localStorage for workload persistence

## Application structure

```text
meterwise/
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   └── WorkloadForm.tsx
│   └── lib/
│       ├── pricing/
│       │   ├── types.ts
│       │   └── catalogue.ts
│       └── engine/
│           ├── calculate.ts
│           ├── optimize.ts
│           ├── pipeline.ts
│           └── aggregate.ts
├── PRICING_SOURCES.md
├── MODEL_TIERS.md
└── ARCHITECTURE.md
```

## Core modules

### 1. Pricing catalogue

`src/lib/pricing/catalogue.ts`

Contains supported models, providers, token prices,
caching availability, batch support and provisional quality tiers.

### 2. Type definitions

`src/lib/pricing/types.ts`

Defines the shared data structures:

- ModelPricing
- Workload
- CostBreakdown
- Provider
- QualityTier
- TaskType
- QualityRequirement

### 3. Baseline calculation

`src/lib/engine/calculate.ts`

Calculates monthly input and output token costs for each workload.

Formula:

```text
Input cost = input tokens / 1,000,000 × input price
Output cost = output tokens / 1,000,000 × output price

Baseline cost = input cost + output cost
```

### 4. Optimization engine

`src/lib/engine/optimize.ts`

Evaluates:

- Same-provider model downgrade
- Prompt caching
- Batch processing
- Cross-provider smart routing

### 5. Optimization pipeline

`src/lib/engine/pipeline.ts`

Applies optimization decisions sequentially.

The pipeline chooses either a same-provider downgrade or
cross-provider smart routing, rather than counting both replacements.

It then evaluates caching, batch processing and the
Meterline committed-capacity scenario.

### 6. Aggregation

`src/lib/engine/aggregate.ts`

Combines individual workload results into:

- Total baseline cost
- Total optimized cost
- Monthly savings
- Annual savings
- Savings percentage
- Per-workload optimization breakdowns

## Data flow

```text
User input
    |
    v
Workload validation
    |
    v
Pricing catalogue lookup
    |
    v
Baseline cost calculation
    |
    v
Model replacement evaluation
    |
    v
Prompt caching evaluation
    |
    v
Batch processing evaluation
    |
    v
Committed capacity scenario
    |
    v
Workload aggregation
    |
    v
Results dashboard
```

## Cost calculation philosophy

All cost calculations are deterministic.

The application does not use an LLM to calculate token costs or
optimization savings.

Future natural-language workload parsing may use an LLM, but parsed
values must be validated before entering the calculation engine.

## Persistence

Workloads are currently stored in browser localStorage.

No account or login is required for the current MVP.

## Testing

Vitest is used for unit tests covering:

- Baseline cost calculations
- Model downgrade recommendations
- Caching calculations
- Batch calculations
- Smart routing
- Optimization pipeline
- Workload aggregation

## Known limitations

- Model quality tiers are provisional.
- Pricing is based on dated catalogue snapshots.
- Cache calculations use simplified reuse assumptions.
- Provider-specific cache expiry and minimum token requirements
  are not fully modeled.
- The committed-capacity discount is a scenario assumption.
- Natural-language parsing, persistent backend storage and
  production lead capture are not yet implemented.
