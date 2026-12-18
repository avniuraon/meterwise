
import WorkloadForm from "../components/WorkloadForm";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#09090b] text-white">
      <nav className="flex items-center justify-between border-b border-white/10 px-8 py-6">
        <h1 className="text-2xl font-bold tracking-tight">
          meterwise<span className="text-blue-500">.</span>
        </h1>

        <span className="text-sm text-gray-400">
          Powered by Meterline
        </span>
      </nav>

      <section className="mx-auto max-w-5xl px-6 py-28 text-center">
        <div className="mb-8 inline-block rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-sm text-blue-400">
          Free LLM Cost Optimizer
        </div>

        <h2 className="text-5xl font-bold leading-tight tracking-tight md:text-7xl">
          Stop overpaying
          <br />
          for <span className="text-blue-500">AI.</span>
        </h2>

        <p className="mx-auto mt-8 max-w-2xl text-lg text-gray-400">
          Discover how much you could save on your LLM API
          spending with smarter model selection, caching,
          batch processing and intelligent routing.
        </p>

        <a
          href="#optimizer"
          className="mt-10 inline-block rounded-xl bg-blue-600 px-8 py-4 font-semibold transition hover:bg-blue-500"
        >
          Optimize my LLM costs →
        </a>

        <p className="mt-5 text-sm text-gray-500">
          Free forever · No login required
        </p>
      </section>

      <div id="optimizer">
        <WorkloadForm />
      </div>
    </main>
  );
}
