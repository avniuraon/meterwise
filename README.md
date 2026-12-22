
# Meterwise

**Stop overpaying for AI.**

Meterwise is a free LLM API cost optimizer that helps developers and teams understand their AI spending and identify potential savings through smarter model selection, prompt caching, batch processing, and intelligent routing.

**Free forever · No login required**

[Live Demo](https://meterwise-gamma.vercel.app/)

---

## Features

### Cost Optimization
- **Multi-workload analysis:** Add and compare multiple LLM workloads.
- **Baseline cost calculation:** Estimate monthly input and output token costs.
- **Model downgrade:** Identify cheaper models that satisfy workload quality requirements.
- **Prompt caching:** Estimate savings from repeated prompt prefixes, including cache-write costs.
- **Batch processing:** Estimate savings from workloads that can tolerate delayed processing.
- **Smart routing:** Explore lower-cost alternatives across providers while respecting quality requirements.
- **Committed capacity:** Evaluate an illustrative 20% discount scenario.

### User Experience
- **Natural-language intake:** Describe workloads in plain English and convert them into editable structured inputs.
- **Results dashboard:** Compare current and optimized monthly spending, annual savings, and optimization breakdowns.
- **Local persistence:** Keep workloads available across browser reloads using localStorage.
- **Shareable reports:** Generate public report links with sensitive contact information excluded.
- **Lead capture:** Submit contact details for follow-up through the backend.
- **Price interest registration:** Register interest in potential future pricing updates.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Optimization engine | TypeScript |
| Testing | Vitest |
| Database | Supabase |
| Rate limiting | Upstash Redis |
| AI intake | LLM-powered structured workload extraction |
| Email | Resend |
| Deployment | Vercel |

---

## Getting Started

### Prerequisites

- Node.js
- npm
- Git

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

Create a local environment file:

```bash
cp .env.example .env.local
```

Configure the required environment variables using `.env.example` as the reference.

Do not commit API keys, database credentials, or other secrets.

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## How It Works

1. Add one or more AI workloads manually or through natural-language intake.
2. Select the provider and current model.
3. Enter monthly request volume and average input/output token usage.
4. Specify task type and quality requirements.
5. Enter repeated-prefix and delayable-workload percentages.
6. Run the optimization engine.
7. Compare estimated baseline and optimized spending.
8. Review individual optimization opportunities and their trade-offs.
9. Generate a shareable report if needed.

---

## Optimization Strategy

Meterwise evaluates multiple optimization opportunities.

### 1. Model Replacement

The engine considers either:
- A cheaper model from the same provider.
- A suitable alternative through smart routing.

These replacement strategies are mutually exclusive to avoid double-counting savings.

### 2. Prompt Caching

Estimates savings from repeated prompt prefixes while accounting for an initial cache-write cost.

### 3. Batch Processing

Evaluates potential discounts for workloads that can tolerate delayed processing.

### 4. Committed Capacity

Models an illustrative 20% discount scenario.

This is an assumption for comparison, not a verified commercial offer.

### Calculation Order

The optimization pipeline applies the following order:

1. Model downgrade or smart routing.
2. Prompt caching.
3. Batch processing.
4. Committed-capacity discount.

This ordering is intended to avoid overlapping optimization calculations.

---

## Backend Features

Meterwise includes API routes for:

- Natural-language workload intake.
- Lead submission and persistence.
- Price-interest registration.
- Report creation.
- Public report retrieval.

Backend protections include request validation, input-size limits, and rate limiting on supported endpoints.

Transactional email delivery depends on valid email-service configuration and provider acceptance.

---

## Testing

Run the automated test suite:

```bash
npm test
```

Check TypeScript:

```bash
npx tsc --noEmit
```

Run ESLint:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

Continuous integration is configured through GitHub Actions.

---

## Project Structure

```text
meterwise/
├── .github/
│   └── workflows/
│       └── ci.yml
├── app/
│   ├── api/
│   │   ├── alerts/
│   │   ├── intake/
│   │   ├── leads/
│   │   └── reports/
│   ├── report/
│   │   └── [id]/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── LeadCapture.tsx
│   ├── NaturalLanguageIntake.tsx
│   ├── PriceDropAlert.tsx
│   └── WorkloadForm.tsx
├── lib/
│   ├── email/
│   ├── engine/
│   ├── pricing/
│   ├── reports/
│   └── supabase.ts
├── ARCHITECTURE.md
├── BUILD_LOG.md
├── CUSTOMER_CONVERSATIONS.md
├── GTM.md
├── LANDING_COPY.md
├── METRICS.md
├── MODEL_TIERS.md
├── PRICING_SOURCES.md
├── PROMPTS.md
├── RETRO.md
├── TESTS.md
├── UNIT_ECONOMICS.md
└── README.md
```

---

## Pricing and Accuracy

Pricing information is maintained in a model catalogue rather than fetched live for every calculation.

Refer to:

- [Pricing Sources](./PRICING_SOURCES.md)
- [Model Tiers](./MODEL_TIERS.md)
- [Architecture](./ARCHITECTURE.md)

Important assumptions:

- Savings are estimates, not guaranteed reductions in provider invoices.
- Model quality tiers are provisional routing categories, not benchmark-equivalence guarantees.
- Prompt caching estimates use simplified cache-reuse assumptions.
- Provider-specific caching eligibility, minimum thresholds, and expiry policies may affect actual results.
- The committed-capacity discount is illustrative and must be confirmed before being treated as an available commercial offer.

---

## Current Limitations

- Pricing is based on a maintained catalogue and is not fetched live.
- Actual provider billing data is not automatically imported.
- Model quality equivalence is not independently benchmark-verified.
- Cache expiry and provider-specific minimum thresholds are simplified.
- Natural-language extraction depends on the configured LLM service.
- Price-interest registration records interest; it does not currently provide automated price monitoring or guaranteed notifications.
- Cost estimates depend on the accuracy of user-entered workload assumptions.

---

## Documentation

Additional project documentation:

| Document | Description |
|---|---|
| `ARCHITECTURE.md` | System design and component responsibilities |
| `BUILD_LOG.md` | Development progress |
| `PRICING_SOURCES.md` | Model pricing references |
| `MODEL_TIERS.md` | Model quality and routing categories |
| `PROMPTS.md` | AI intake prompt design |
| `TESTS.md` | Testing strategy and coverage |
| `RETRO.md` | Project retrospective |
| `GTM.md` | Go-to-market strategy |
| `UNIT_ECONOMICS.md` | Cost and revenue assumptions |
| `METRICS.md` | Product measurement framework |
| `CUSTOMER_CONVERSATIONS.md` | Customer discovery plan and records |
| `LANDING_COPY.md` | Landing-page messaging |

---

## Screenshots and Demo

Add genuine screenshots of the deployed application here:

- Landing page
- Workload configuration
- Optimization results
- Shareable report

Add a demo video link when available.

---

## License

To be determined.
