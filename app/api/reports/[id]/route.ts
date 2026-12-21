
import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { sanitizeReport } from "@/lib/reports/sanitize";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  { params }: RouteContext
) {
  try {
    const { id } = await params;

    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "Invalid report ID." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("reports")
      .select("id, report_data, created_at, expires_at")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("REPORT_READ_ERROR:", error);
      throw new Error("Could not retrieve report.");
    }

    if (!data) {
      return NextResponse.json(
        { error: "Report not found." },
        { status: 404 }
      );
    }

    if (
      data.expires_at &&
      new Date(data.expires_at).getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "This report has expired." },
        { status: 410 }
      );
    }

    const report = sanitizeReport(data.report_data);

    return NextResponse.json(
      {
        id: data.id,
        createdAt: data.created_at,
        report,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=60, s-maxage=300",
        },
      }
    );
  } catch (error) {
    console.error("PUBLIC_REPORT_ERROR:", error);

    return NextResponse.json(
      { error: "Could not load report." },
      { status: 500 }
    );
  }
}
