import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { supabase } from "@/lib/supabase";

const MAX_BODY_SIZE = 10 * 1024;
const MAX_REQUESTS_PER_HOUR = 5;

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export async function POST(request: NextRequest) {
  try {
    const contentLength = Number(
      request.headers.get("content-length") || 0
    );

    if (contentLength > MAX_BODY_SIZE) {
      return NextResponse.json(
        { error: "Request is too large." },
        { status: 413 }
      );
    }

    const rawBody = await request.text();

    if (new TextEncoder().encode(rawBody).length > MAX_BODY_SIZE) {
      return NextResponse.json(
        { error: "Request is too large." },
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

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "Invalid request data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    const email =
      typeof data.email === "string"
        ? data.email.trim().toLowerCase()
        : "";

    const company =
      typeof data.company === "string"
        ? data.company.trim()
        : "";

    const role =
      typeof data.role === "string"
        ? data.role.trim()
        : "";

    const monthlySpendBand =
      typeof data.monthlySpendBand === "string"
        ? data.monthlySpendBand
        : null;

    const reportId = data.reportId ?? null;

    if (!isValidEmail(email) || email.length > 254) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (company.length > 200 || role.length > 200) {
      return NextResponse.json(
        {
          error: "Company and role must be under 200 characters.",
        },
        { status: 400 }
      );
    }

    const validSpendBands = [
      null,
      "under_50",
      "50_250",
      "250_1000",
      "1000_5000",
      "5000_plus",
    ];

    if (!validSpendBands.includes(monthlySpendBand)) {
      return NextResponse.json(
        { error: "Invalid monthly spending range." },
        { status: 400 }
      );
    }

    if (
      reportId !== null &&
      (typeof reportId !== "string" || reportId.length > 100)
    ) {
      return NextResponse.json(
        { error: "Invalid report ID." },
        { status: 400 }
      );
    }

    const redisUrl = process.env.UPSTASH_REDIS_REST_URL
      ?.trim()
      .replace(/^["']|["']$/g, "")
      .replace(/\/+$/, "");

    const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

    if (!redisUrl || !redisToken) {
      return NextResponse.json(
        { error: "Lead capture is temporarily unavailable." },
        { status: 503 }
      );
    }

    const ipHash = createHash("sha256")
      .update(getClientIp(request))
      .digest("hex");

    const rateLimitKey = `meterwise:leads:${ipHash}`;

    const redisResponse = await fetch(`${redisUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", rateLimitKey],
        ["EXPIRE", rateLimitKey, 3600, "NX"],
      ]),
      cache: "no-store",
    });

    if (!redisResponse.ok) {
      throw new Error("Lead rate-limit service failed.");
    }

    const redisData = await redisResponse.json();
    const requestCount = Number(redisData?.[0]?.result);

    if (!Number.isFinite(requestCount)) {
      throw new Error("Invalid rate-limit response.");
    }

    if (requestCount > MAX_REQUESTS_PER_HOUR) {
      return NextResponse.json(
        {
          error: "Too many submissions. Please try again later.",
        },
        { status: 429 }
      );
    }

    const { error: insertError } = await supabase
      .from("leads")
      .insert({
        email,
        company: company || null,
        role: role || null,
        monthly_spend_band: monthlySpendBand,
        report_id: reportId,
        source: "meterwise-cost-optimizer",
      });

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({
          success: true,
          emailSent: false,
          message: "Thanks! Your details are already registered.",
        });
      }

      console.error("LEAD_INSERT_ERROR:", insertError.message);
      throw new Error("Could not save lead.");
    }

    let emailSent = false;

    if (reportId) {
      try {
        const { data: reportRow, error: reportError } =
          await supabase
            .from("reports")
            .select("id")
            .eq("id", reportId)
            .maybeSingle();

        if (reportError || !reportRow) {
          throw new Error("Report not found.");
        }

        const appUrl =
          process.env.NEXT_PUBLIC_APP_URL ||
          new URL(request.url).origin;

        const reportUrl = new URL(
          `/report/${encodeURIComponent(reportId)}`,
          appUrl
        ).toString();

        const { sendReportEmail } = await import(
          "@/lib/email/send-report-email"
        );

        await sendReportEmail({
          to: email,
          reportUrl,
        });

        emailSent = true;
      } catch (error) {
        console.error("LEAD_REPORT_EMAIL_ERROR:", error);
      }
    }

    return NextResponse.json(
      {
        success: true,
        emailSent,
        message: "Thanks! Your details have been saved.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("LEAD_CAPTURE_ERROR:", error);

    return NextResponse.json(
      {
        error: "Could not save your details. Please try again.",
      },
      { status: 500 }
    );
  }
}