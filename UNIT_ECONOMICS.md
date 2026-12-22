
# Unit Economics

## Purpose

This document outlines the illustrative unit economics behind Meterwise, a free LLM cost optimization tool. The goal is to understand how the product could create value for users while remaining financially sustainable.

All figures below are planning assumptions, not actual Meterline financial data.

## 1. Value delivered to users

Meterwise helps teams identify opportunities to reduce their monthly LLM API spending through:

- Selecting lower-cost models that satisfy quality requirements.
- Caching repeated prompt prefixes where supported.
- Batching workloads that can tolerate delayed processing.
- Routing requests to suitable models.
- Evaluating illustrative committed-capacity discounts.

The primary value metric is estimated monthly savings.

For example, a workload with an estimated current spend of $2,800 and optimized spend of $231.48 would show potential savings of $2,568.52 per month.

These figures are scenario estimates generated from the entered workload assumptions and pricing catalogue. They are not guaranteed savings or a promise of production performance.

## 2. Potential revenue model

The initial product is free and does not require an account.

A possible future business model could include:

1. **Free optimizer:** Public cost estimates and optimization recommendations.
2. **Team plan:** Saved workloads, shared reports, and recurring cost analysis.
3. **Enterprise plan:** Organization-wide usage analysis, governance controls, and custom optimization policies.
4. **Qualified business leads:** Users with substantial potential savings may choose to express interest in a conversation with a provider.

No paid subscription or enterprise revenue is assumed in the current implementation.

## 3. Cost structure

Potential operating costs include:

| Cost category | Main cost driver |
| --- | --- |
| Hosting | Requests, compute, and bandwidth |
| Database | Stored reports and lead records |
| AI intake | LLM tokens used to interpret natural-language workloads |
| Email | Transactional email delivery |
| Rate limiting | Request counters and storage |
| Maintenance | Engineering and operational effort |

The deterministic optimization engine does not require an LLM call for every calculation. This keeps the core cost analysis relatively inexpensive and makes results reproducible.

Natural-language intake is the component most likely to introduce variable inference costs. It should therefore have strict request limits, input-size validation, and a daily spending cap.

## 4. Illustrative cost-control assumptions

The implementation uses a $5 daily budget assumption for LLM-powered intake.

This is a protective planning limit, not a measured production cost.

The committed-capacity optimization uses an illustrative 20% discount assumption. Actual discounts depend on provider, contract, usage commitment, and eligibility. Users should verify commercial terms before making purchasing decisions.

Pricing data should be reviewed regularly because model prices and provider offerings can change.

## 5. Break-even thinking

A future paid plan would need to generate enough recurring revenue to cover:

- Infrastructure and database costs.
- AI inference and email expenses.
- Customer support and maintenance.
- Product development and security work.

A useful future metric would be contribution margin per active customer:

**Contribution margin = Revenue per customer − Variable cost per customer**

The current project does not have verified customer acquisition costs, conversion rates, retention data, or subscription revenue. Therefore, a credible break-even estimate cannot yet be calculated.

## 6. Metrics to validate

Before introducing paid plans, the following should be measured:

- Number of completed cost analyses.
- Percentage of visitors who add at least one workload.
- Average estimated monthly savings per analysis.
- Percentage of users who generate a shareable report.
- Natural-language intake cost per successful request.
- Lead submission and qualified-lead rates.
- Repeat usage over time.
- Infrastructure cost per active user.

These measurements would help determine whether users receive enough recurring value to justify a paid product.

## 7. Current limitations

Meterwise currently provides estimates based on user-entered workloads and a maintained pricing catalogue. It does not directly inspect provider billing accounts or verify actual production usage.

Its recommendations should be treated as decision support rather than guaranteed cost reductions.

The current implementation also does not establish actual revenue, customer acquisition cost, lifetime value, or profitability. Those figures require real usage and commercial data.
