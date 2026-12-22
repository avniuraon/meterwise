
# Product Metrics

## 1. Objective

Meterwise aims to help developers and teams understand their LLM API spending and identify practical optimization opportunities.

The product should be evaluated on whether users can successfully analyze workloads, understand recommendations, and take useful next steps.

The following metrics are proposed for tracking. They are not claims about measured production performance.

## 2. Acquisition

| Metric | Definition |
| --- | --- |
| Unique visitors | Distinct visitors to the landing page during a reporting period |
| Landing-page conversion | Percentage of visitors who start a cost analysis |
| Traffic source | Source of visits, such as direct, search, or referrals |
| Report sharing | Number of generated reports that are shared |

## 3. Activation

The primary activation event is a user successfully completing an optimization analysis.

Track:

- Workload creation.
- Number of workloads added per analysis.
- Successful calculation completion.
- Natural-language intake attempts and successful conversions.
- Percentage of users who generate a report after analysis.

A useful activation rate is:

**Activation rate = Completed analyses / Unique visitors × 100**

## 4. Core Value

The main product-value metric is estimated monthly savings.

Additional metrics:

- Average estimated monthly savings per completed analysis.
- Median estimated savings.
- Percentage of analyses with positive estimated savings.
- Number of optimization levers identified.
- Distribution of recommendations by optimization strategy.
- Percentage of recommendations that satisfy the selected quality requirement.

Savings should always be presented as estimates rather than verified reductions in actual provider bills.

## 5. Engagement

Potential engagement metrics include:

- Repeat analyses per visitor.
- Number of workloads in each analysis.
- Shareable reports generated.
- Return visits.
- Time between first and subsequent analyses.

These metrics can help determine whether users find ongoing value beyond a single cost estimate.

## 6. Lead Conversion

Meterwise includes lead and price-interest capture.

Track:

- Lead form submissions.
- Valid submissions accepted by the API.
- Successfully saved database records.
- Transactional emails successfully sent.
- Price-interest registrations.

An API response indicating that a lead was saved does not necessarily mean an email was delivered. These events should be tracked separately.

## 7. Reliability and Cost

Operational metrics should include:

| Metric | Why it matters |
| --- | --- |
| API error rate | Identifies failing requests |
| Calculation latency | Measures optimization responsiveness |
| Intake failure rate | Identifies natural-language parsing issues |
| LLM spend | Tracks variable inference costs |
| Rate-limit rejections | Helps detect abuse and excessive usage |
| Database errors | Measures persistence reliability |

The natural-language intake endpoint should remain within its configured daily spending limit.

## 8. Initial Measurement Plan

The first measurement phase should establish a baseline rather than optimize for arbitrary targets.

Suggested approach:

1. Instrument landing-page visits and analysis starts.
2. Record successful calculation completions.
3. Track report generation.
4. Separate lead persistence from email delivery.
5. Measure inference usage and failures.
6. Review the results weekly.

Any targets should be set after collecting enough real usage data to understand the baseline.

## 9. Current Limitations

The current project does not establish verified analytics for unique visitors, activation, retention, conversion, or customer revenue.

The metrics above are a proposed measurement framework. They must not be presented as actual product performance until instrumentation and real usage data support them.

The next product iteration should prioritize reliable event tracking and a simple dashboard for reviewing these metrics.
