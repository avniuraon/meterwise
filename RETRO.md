# Meterwise — Project Retrospective

## 1. What went well during the project?

One of the strongest parts of building Meterwise was turning a broad problem into a working application with a clear user journey. The goal was to help developers and teams understand how much they spend on LLM APIs and identify practical ways to reduce that cost.

I focused on making the application useful without requiring users to create an account. Users can enter multiple workloads, specify token usage and task requirements, and receive an estimated cost analysis.

The optimization engine was another important part of the project. Rather than presenting a single generic discount, it evaluates different optimization strategies, including model downgrading, prompt caching, batch processing, routing and committed capacity.

I also worked on making the results explainable. Users should be able to understand where estimated savings come from instead of receiving an unexplained final number.

The public report feature, workload persistence and lead capture helped extend the experience beyond a basic calculator. Overall, the project brought together frontend development, backend APIs, database integration and deterministic cost calculations.

## 2. What was the most challenging part?

The most challenging part was designing an optimization pipeline that could calculate savings without double-counting them.

Different optimization strategies affect different parts of an LLM workload. For example, caching changes the cost of repeated input tokens, while batch processing applies to traffic that can tolerate delayed execution. Model downgrading and intelligent routing also affect which model processes requests.

Applying every percentage independently to the original cost would produce misleading savings. I therefore structured the pipeline so that optimization stages operate on the remaining cost after earlier stages.

Another challenge was respecting quality requirements. A cheaper model is not automatically a suitable replacement for a workload. The routing logic needed to consider task requirements and quality constraints before recommending alternatives.

Integrating external services introduced additional complexity. Database operations, rate limiting and email delivery needed to fail gracefully without making the entire application unusable.

These challenges reinforced the importance of separating calculation logic from UI components and testing individual optimization functions independently.

## 3. What technical decisions and trade-offs did you make?

I chose Next.js and TypeScript because they provide a practical structure for building both the frontend and backend API routes in one application.

I kept the main optimization calculations deterministic rather than depending on an LLM to generate savings estimates. An LLM can help users translate natural-language descriptions into structured workload information, but the financial calculations should remain reproducible and testable.

I also chose to support manual workload entry as a fallback. Natural-language intake can be convenient, but users should still be able to use the application when the configured AI service is unavailable.

For persistence, I used Supabase for reports and lead information. Upstash Redis provides rate limiting for public API endpoints. Resend is used for report email delivery when the required environment variables are configured.

One important trade-off concerns committed capacity. The application uses an illustrative 20% discount assumption rather than presenting it as a verified commercial offer. This makes the calculation useful for scenario exploration while keeping the assumption transparent.

The application also avoids requiring login. This reduces friction for first-time users, although it means public endpoints need careful validation and rate limiting.

## 4. What would you improve if you had more time?

I would first improve the pricing catalogue update process. Model prices change frequently, and manually maintained pricing information can become outdated. A more reliable approach would include scheduled pricing checks, source timestamps and a clear distinction between verified prices and estimates.

I would also expand the test suite around edge cases in the optimization engine. In particular, I would test combinations of caching, routing and batch processing across a wider variety of workloads.

Another improvement would be a more detailed explanation of each recommendation. Users could benefit from seeing why a model was selected, which quality constraints were applied and how much traffic is affected by each optimization.

I would also improve observability. Structured logs, error tracking and basic performance monitoring would make it easier to identify failures in public API routes and external integrations.

Finally, I would explore more realistic provider-specific pricing scenarios, including different caching rules, batch discounts and context-length pricing. These improvements would make the estimates more useful for teams operating production workloads.

## 5. What did you learn from building Meterwise?

Building Meterwise helped me understand that a useful developer tool requires more than a functional interface. The underlying calculations, data validation, error handling and assumptions are equally important.

I learned to think more carefully about how different optimization strategies interact. A cost-saving feature should not simply advertise a percentage reduction; it should explain the assumptions and calculation behind that reduction.

The project also strengthened my understanding of full-stack development. I worked across React components, TypeScript, Next.js API routes, database operations, external service integration and deployment.

Another important lesson was the value of graceful fallbacks. A natural-language interface is useful, but a manual workflow ensures that the core product remains accessible when an external AI service is unavailable.

I also learned to treat security and reliability as part of product development. Public endpoints need input validation, request-size limits and rate limiting. Sensitive information should not appear in shareable reports.

If I continue developing Meterwise, I want to focus on improving pricing accuracy, recommendation quality and production observability. The project gave me practical experience connecting backend engineering decisions with a real user-facing problem.