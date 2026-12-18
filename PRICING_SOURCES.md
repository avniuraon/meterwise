
# Pricing Sources

Last reviewed: December 18, 2026

All prices in the Meterwise catalogue are expressed in USD per
1 million tokens.

## Official provider sources

| Provider | Official source | Pricing notes |
|---|---|---|
| OpenAI | https://developers.openai.com/api/docs/pricing | Standard short-context rates; prompt caching and Batch pricing are model-specific. |
| Anthropic | https://platform.claude.com/docs/en/about-claude/pricing | Standard API rates; cache write duration affects pricing. |
| Mistral | https://docs.mistral.ai/inference/pricing | Cached input availability varies by model. |
| Groq | https://console.groq.com/docs/models | Model-specific input, output and cached-input rates. |

## Catalogue assumptions

- Prices are snapshots, not live provider quotes.
- Prices can change without notice.
- OpenAI cache-write estimates use 30-minute writes.
- Anthropic cache-write estimates use 5-minute writes.
- Batch discounts are applied only to workloads marked delayable.
- Caching estimates assume a reusable repeated prefix.
- Actual cache expiry, minimum token requirements and provider-specific rules may change costs.
- Unsupported caching or batch features must not be treated as available.

## Optimization assumptions

Meterwise uses deterministic calculations for cost estimates.

Quality tiers (`frontier`, `mid`, `small`) are provisional routing categories.
They do not establish benchmark equivalence between models.

The 20% Meterline committed-capacity discount is a scenario assumption,
not a provider discount. It must be confirmed by Meterline before
being presented as an available commercial offer.

## Disclaimer

Meterwise provides estimates based on published pricing and declared
workload assumptions. Actual invoices may differ because of context
length, caching behaviour, request structure, provider-specific
discounts, taxes, rate limits and other billing conditions.

Verify current provider pricing before making purchasing decisions.
