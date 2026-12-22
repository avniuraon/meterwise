import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { sanitizeReport } from "@/lib/reports/sanitize";
import { CreateReportRequestSchema } from "@/lib/reports/schema";

const MAX_BODY_SIZE = 100 * 1024;
const REPORT_EXPIRY_DAYS = 90;

export async function POST(request: NextRequest) {
  try {
    const contentLength = Number(
      request.headers.get("content-length") || 0
    );

    if (contentLength > MAX_BODY_SIZE) {
      return NextResponse.json(
        { error: "Report is too large." },
        { status: 413 }
      );
    }

    const rawBody = await request.text();

    if (new TextEncoder().encode(rawBody).length > MAX_BODY_SIZE) {
      return NextResponse.json(
        { error: "Report is too large." },
        { status: 413 }
      );
    }

    let body: unknown;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request." },
        { status: 400 }
      );
    }

    const parsed = CreateReportRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid report data.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const report = sanitizeReport(parsed.data.report);

    const expiresAt = new Date(
      Date.now() +
        REPORT_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data, error } = await supabase
      .from("reports")
      .insert({
        report_data: report,
        monthly_savings: report.totals.monthlySavings,
        expires_at: expiresAt,
      })
      .select("id, created_at, expires_at")
      .single();

    if (error) {
      console.error("REPORT_INSERT_ERROR:", {
        message: error.message,
        code: error.code,
        details: error.details,
      });

      throw new Error("Could not store report.");
    }

    const baseUrl = (
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin
    ).replace(/\/+$/, "");

    return NextResponse.json(
      {
        success: true,
        reportId: data.id,
        reportUrl: `${baseUrl}/report/${data.id}`,
        createdAt: data.created_at,
        expiresAt: data.expires_at,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("REPORT_SAVE_ERROR:", error);

    return NextResponse.json(
      { error: "Could not create your report." },
      { status: 500 }
    );
  }
}