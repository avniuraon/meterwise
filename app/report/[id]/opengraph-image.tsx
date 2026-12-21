
import { ImageResponse } from "next/og";
import { supabase } from "@/lib/supabase";
import { sanitizeReport } from "@/lib/reports/sanitize";

export const alt = "Meterwise AI cost optimization report";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function OpenGraphImage({ params }: Props) {
  const { id } = await params;

  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  let savings = 0;

  if (uuid.test(id)) {
    const { data, error } = await supabase
      .from("reports")
      .select("report_data, expires_at")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      const expired =
        data.expires_at &&
        new Date(data.expires_at).getTime() <= Date.now();

      if (!expired) {
        try {
          const report = sanitizeReport(data.report_data);
          savings = report.totals.monthlySavings;
        } catch {
          savings = 0;
        }
      }
    }
  }

  const formattedSavings = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(savings);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "75px",
          background: "#09090b",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            color: "#60a5fa",
            fontSize: 34,
            fontWeight: 700,
          }}
        >
          METERWISE
        </div>

        <div
          style={{
            marginTop: 50,
            fontSize: 32,
            color: "#a1a1aa",
          }}
        >
          Estimated monthly AI cost savings
        </div>

        <div
          style={{
            marginTop: 15,
            fontSize: 100,
            fontWeight: 800,
            color: "#4ade80",
          }}
        >
          {formattedSavings}
        </div>

        <div
          style={{
            marginTop: 35,
            fontSize: 27,
            color: "#d4d4d8",
          }}
        >
          AI workload cost optimization report
        </div>
      </div>
    ),
    size
  );
}
