
export default function LoadingReport() {
  return (
    <main className="min-h-screen bg-[#09090b] px-5 py-12 text-white">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6">
        <div className="h-8 w-40 rounded bg-white/10" />
        <div className="h-64 rounded-2xl bg-white/10" />
        <div className="h-48 rounded-2xl bg-white/10" />
        <div className="h-48 rounded-2xl bg-white/10" />
      </div>
    </main>
  );
}
