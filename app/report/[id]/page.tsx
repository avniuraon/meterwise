
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { PublicReport } from "@/lib/reports/schema";

type PageProps = {
  params: Promise<{ id: string }>;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://meterwise-gamma.vercel.app"
).replace(/\/$/, "");

function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

async function getReport(id: string) {
  if (!UUID_REGEX.test(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from("reports")
    .select("report_data, expires_at, created_at")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  if (
    data.expires_at &&
    new Date(data.expires_at).getTime() <= Date.now()
  ) {
    return null;
  }

  return data.report_data as PublicReport;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getReport(id);

  if (!report) {
    return {
      title: "Cost report unavailable | Meterwise",
      description:
        "This Meterwise cost report could not be found or has expired.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const savings = money(report.totals.monthlySavings);
  const title = `Potentially save ${savings}/month with Meterwise`;
  const description =
    `Explore an AI workload cost analysis covering ` +
    `${report.totals.workloadCount} workload(s), with estimated ` +
    `monthly savings of ${savings}.`;

  const reportUrl = `${APP_URL}/report/${id}`;
  const imageUrl = `${reportUrl}/opengraph-image`;

  return {
    title,
    description,
    alternates: {
      canonical: reportUrl,
    },
    openGraph: {
      type: "article",
      url: reportUrl,
      siteName: "Meterwise",
      title,
      description,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: "Meterwise AI cost optimization report",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function PublicReportPage({
  params,
}: PageProps) {
  const { id } = await params;
  const report = await getReport(id);

  if (!report) {
    notFound();
  }

  const contributions = [
    { label: "Model downgrade", value: report.levers.downgrade },
    { label: "Prompt caching", value: report.levers.caching },
    { label: "Batch processing", value: report.levers.batch },
    { label: "Smart routing", value: report.levers.routing },
    {
      label: "Committed capacity (illustrative 20%)",
      value: report.levers.committedCapacity,
    },
  ];

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-12 text-white">
      <div className="mx-auto max-w-4xl space-y-10">
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="text-xl font-bold tracking-tight"
          >
            Meterwise
          </Link>

          <span className="text-sm text-slate-400">
            Public AI workload cost report
          </span>
        </header>

        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-8">
          <p className="text-sm text-slate-400">
            Estimated monthly savings
          </p>

          <h1 className="mt-3 text-5xl font-bold tracking-tight">
            {money(report.totals.monthlySavings)}
          </h1>

          <p className="mt-2 text-emerald-400">
            {report.totals.savingsPercentage.toFixed(1)}% estimated
            monthly cost reduction
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            <Metric
              label="Current monthly cost"
              value={money(report.totals.baselineCost)}
            />
            <Metric
              label="Optimized monthly cost"
              value={money(report.totals.optimizedCost)}
            />
            <Metric
              label="Annual savings"
              value={money(report.totals.annualSavings)}
            />
          </div>
        </section>

        <section>
          <h2 className="mb-5 text-2xl font-semibold">
            Workload breakdown
          </h2>

          <p className="mb-4 text-sm text-slate-400">
            {report.totals.workloadCount} workloads analyzed
          </p>

          <div className="space-y-5">
            {report.workloads.map((workload) => (
              <article
                key={workload.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-6"
              >
                <h3 className="text-lg font-semibold">
                  {workload.modelId}
                </h3>

                <p className="mt-1 text-sm text-slate-400">
                  {workload.provider} · {workload.taskType}
                </p>

                <p className="mt-4 text-xl font-semibold text-emerald-400">
                  {money(workload.savings)} saved
                </p>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Metric
                    label="Current cost"
                    value={money(workload.currentCost)}
                  />
                  <Metric
                    label="Optimized cost"
                    value={money(workload.optimizedCost)}
                  />
                </div>

                <div className="mt-6 border-t border-slate-800 pt-5">
                  <p className="text-sm font-semibold text-slate-200">
                    Recommendation
                  </p>

                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    {workload.recommendation}
                  </p>

                  {workload.reason && (
                    <p className="mt-3 text-sm leading-6 text-slate-500">
                      {workload.reason}
                    </p>
                  )}
                </div>

                <p className="mt-5 text-xs text-slate-500">
                  {workload.requestsPerMonth.toLocaleString()} requests
                  per month · {workload.avgInputTokens.toLocaleString()}
                  average input tokens ·{" "}
                  {workload.avgOutputTokens.toLocaleString()} average
                  output tokens
                </p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-5 text-2xl font-semibold">
            Savings contributions
          </h2>

          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6">
            {contributions.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-4 text-sm"
              >
                <span className="text-slate-400">{item.label}</span>
                <span className="font-semibold tabular-nums">
                  {money(item.value)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="text-sm font-semibold text-slate-200">
            Important assumptions
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            Savings are estimates based on the workload inputs and
            configured pricing catalogue. Committed-capacity savings
            use an illustrative flat 20% discount assumption, not a
            verified provider offer. Actual costs and eligibility
            may differ.
          </p>
        </section>

        <footer className="border-t border-slate-800 pt-6 text-sm text-slate-500">
          <p>
            Generated by Meterwise. Estimates depend on workload
            assumptions and published pricing. Actual costs may differ.
          </p>

          <p className="mt-2">
            Report created:{" "}
            {new Date(report.generatedAt).toLocaleDateString("en-US")}
          </p>
        </footer>
      </div>
    </main>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
