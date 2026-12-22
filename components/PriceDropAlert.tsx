
"use client";

import { useState } from "react";

type AlertWorkload = {
  provider: string;
  modelId: string;
  taskType: string;
};

type Props = {
  workloads: AlertWorkload[];
  monthlySavings: number;
  reportId?: string;
};

export default function PriceDropAlert({
  workloads,
  monthlySavings,
  reportId,
}: Props) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function subscribe() {
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/alerts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          workloads,
          monthlySavings,
          reportId: reportId || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not save your interest.");
      }

      setMessage(
        data.message ||
          "Your interest in AI pricing updates has been saved."
      );

      setEmail("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-blue-500/20 bg-blue-500/5 p-5">
      <h4 className="text-base font-semibold text-white">
        Interested in AI price updates?
      </h4>

      <p className="mt-2 text-sm leading-6 text-gray-400">
        Leave your email to register your interest in future AI
        provider pricing updates. We currently collect email
        registrations only. Automated price monitoring and
        notification emails are not yet available.
      </p>

      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void subscribe();
        }}
      >
        <input
          type="email"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Your email address"
          aria-label="Your email address"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#18181b] px-4 py-3 text-sm text-white outline-none focus:border-blue-500"
        />

        <button
          type="submit"
          disabled={loading || !email.trim()}
          className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Saving..." : "Register interest"}
        </button>
      </form>

      {message && (
        <p className="mt-3 text-sm text-green-400" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      <p className="mt-3 text-xs text-gray-500">
        Your email is stored privately and is not displayed in public reports.
      </p>
    </div>
  );
}
