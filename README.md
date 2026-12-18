
# Meterwise

**Stop overpaying for AI.**

Meterwise is a free LLM API cost optimizer that helps developers and teams estimate their AI spending and identify potential savings through model selection, prompt caching, batch processing and intelligent routing.

No login required.

## Features

- **Multi-workload analysis:** Add and compare multiple LLM workloads.
- **Baseline cost calculation:** Estimate monthly input and output token costs.
- **Model downgrade:** Find cheaper models from the same provider.
- **Prompt caching:** Estimate savings from repeated prompt prefixes, including an initial cache-write estimate.
- **Batch processing:** Estimate savings for workloads that can tolerate delayed processing.
- **Smart routing:** Compare cheaper models across providers.
- **Committed capacity:** Model a configurable Meterline discount scenario.
- **Results dashboard:** View monthly costs, annual savings and optimization breakdowns.
- **Local persistence:** Save workloads in browser localStorage.

## Tech Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Vitest

## Getting Started

### Prerequisites

- Node.js
- npm

### Installation

Clone the repository:

```bash
git clone <your-repository-url>
cd meterwise
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Testing

Run the automated test suite:

```bash
npm test
```

Check TypeScript:

```bash
npx tsc --noEmit
```

## How It Works

1. Add one or more AI workloads.
2. Select the provider and model.
3. Enter monthly request volume and average token usage.
4. Specify task type and quality requirements.
5. Enter repeated-prefix and delayable-workload percentages.
6. Run the cost optimizer.
7. Compare baseline and optimized spending.

## Optimization Strategy

Meterwise evaluates:

1. Same-provider model downgrade or cross-provider smart routing.
2. Prompt caching.
3. Batch processing.
4. Meterline committed-capacity discount scenario.

Model replacement strategies are mutually exclusive to avoid counting two replacements for the same workload.

## Project Structure

```text
src/
├── app/
├── components/
│   └── WorkloadForm.tsx
└── lib/
    ├── pricing/
    │   ├── types.ts
    │   └── catalogue.ts
    └── engine/
        ├── calculate.ts
        ├── optimize.ts
        ├── pipeline.ts
        └── aggregate.ts

PRICING_SOURCES.md
MODEL_TIERS.md
ARCHITECTURE.md
README.md
```

## Pricing and Accuracy

Pricing is stored as a dated snapshot in the model catalogue.

See:

- [PRICING_SOURCES.md](./PRICING_SOURCES.md)
- [MODEL_TIERS.md](./MODEL_TIERS.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)

Savings are estimates, not guaranteed reductions in provider invoices.

Model quality tiers are provisional routing categories, not benchmark equivalence guarantees. Prompt caching estimates use simplified cache-reuse assumptions.

The Meterline committed-capacity discount is a scenario assumption and must be confirmed before being presented as an available commercial offer.

## Current Limitations

- Pricing is not fetched live.
- Cache expiry and provider-specific minimum cache thresholds are not fully modeled.
- Model quality equivalence is not benchmark-verified.
- Workloads currently persist in browser localStorage.
- Natural-language workload parsing and backend lead capture are planned features.

## License

To be determined.
