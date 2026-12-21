
"use client";

import { useState } from "react";

export default function LeadCapture({
  reportId,
}: {
  reportId?: string;
}) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("");
  const [status, setStatus] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setStatus("");
    setSuccess(false);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          company,
          role,
          monthlySpendBand: monthlySpendBand || null,
          reportId: reportId || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not save your details.");
      }

      setSuccess(true);
      setStatus(
        data.emailSent
          ? "Your details are saved! Your report has been emailed."
          : reportId
            ? "Your details are saved, but the email could not be sent. Please check the server logs."
            : "Your details are saved! Save & Share Report first to receive your report by email."
      );

      setEmail("");
      setCompany("");
      setRole("");
      setMonthlySpendBand("");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-white/10 bg-[#111113] p-6 md:p-8">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-400">
          Save your details
        </p>

        <h2 className="mt-3 text-2xl font-bold text-white">
          Keep your AI cost analysis handy.
        </h2>

        <p className="mt-2 text-sm leading-6 text-gray-400">
          Register your interest and receive your cost analysis by email.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div>
          <label htmlFor="lead-email" className="text-sm font-medium text-gray-300">
            Work email *
          </label>
          <input
            id="lead-email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/10 bg-[#18181b] p-3 text-sm text-white outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label htmlFor="lead-company" className="text-sm font-medium text-gray-300">
            Company
          </label>
          <input
            id="lead-company"
            type="text"
            maxLength={200}
            autoComplete="organization"
            placeholder="Your company (optional)"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/10 bg-[#18181b] p-3 text-sm text-white outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label htmlFor="lead-role" className="text-sm font-medium text-gray-300">
            Your role
          </label>
          <input
            id="lead-role"
            type="text"
            maxLength={200}
            autoComplete="organization-title"
            placeholder="e.g. Software Engineer (optional)"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/10 bg-[#18181b] p-3 text-sm text-white outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label htmlFor="lead-spend" className="text-sm font-medium text-gray-300">
            Monthly LLM spending
          </label>
          <select
            id="lead-spend"
            value={monthlySpendBand}
            onChange={(e) => setMonthlySpendBand(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/10 bg-[#18181b] p-3 text-sm text-white outline-none focus:border-blue-500"
          >
            <option value="">Select a spending range (optional)</option>
            <option value="under_50">Under $50</option>
            <option value="50_250">$50–$250</option>
            <option value="250_1000">$250–$1,000</option>
            <option value="1000_5000">$1,000–$5,000</option>
            <option value="5000_plus">$5,000+</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Saving..." : "Save my details →"}
        </button>

        {status && (
          <p
            role="status"
            aria-live="polite"
            className={`text-sm ${success ? "text-green-400" : "text-red-400"}`}
          >
            {status}
          </p>
        )}

        <p className="text-xs leading-5 text-gray-500">
          Your contact information is stored securely and is not displayed on public reports.
        </p>
      </form>
    </section>
  );
}
