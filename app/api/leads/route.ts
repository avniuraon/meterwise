
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { supabase } from "@/lib/supabase";

const MAX_BODY_SIZE = 10 * 1024;
const MAX_REQUESTS_PER_HOUR = 5;

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getClientIp(request: NextRequest) {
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid request data." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    const email =
      typeof data.email === "string" ? data.email.trim().toLowerCase() : "";

    const monthlySavings = data.monthlySavings;
    const reportId = data.reportId ?? null;
    const workloads = data.workloads;

    if (!isValidEmail(email) || email.length > 254) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (
      typeof monthlySavings !== "number" ||
      !Number.isFinite(monthlySavings) ||
      monthlySavings < -100000000 ||
      monthlySavings > 100000000
    ) {
      return NextResponse.json(
        { error: "Invalid savings value." },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(workloads) ||
      workloads.length < 1 ||
      workloads.length > 100
    ) {
      return NextResponse.json(
        { error: "Please provide between 1 and 100 workloads." },
        { status: 400 }
      );
    }

    const validWorkloads = workloads.every((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return false;
      }

      const workload = item as Record<string, unknown>;

      return (
        typeof workload.provider === "string" &&
        workload.provider.length <= 50 &&
        typeof workload.modelId === "string" &&
        workload.modelId.length <= 150 &&
        typeof workload.taskType === "string" &&
        workload.taskType.length <= 80
      );
    });

    if (!validWorkloads) {
      return NextResponse.json(
        { error: "Invalid workload details." },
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

    // Rate limit with Upstash Redis.
    const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
    const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

    if (!redisUrl || !redisToken) {
      return NextResponse.json(
        { error: "Alert signup is temporarily unavailable." },
        { status: 503 }
      );
    }

    const ipHash = createHash("sha256")
      .update(getClientIp(request))
      .digest("hex");

    const key = `meterwise:alerts:${ipHash}`;

    const redisResponse = await fetch(`${redisUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, 3600, "NX"],
      ]),
      cache: "no-store",
    });

    if (!redisResponse.ok) {
      throw new Error("Alert rate-limit service failed.");
    }

    const redisData = await redisResponse.json();
    const requestCount = Number(redisData?.[0]?.result);

    if (!Number.isFinite(requestCount)) {
      throw new Error("Invalid rate-limit response.");
    }

    if (requestCount > MAX_REQUESTS_PER_HOUR) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again later." },
        { status: 429 }
      );
    }

    // Avoid duplicate active subscriptions for the same email and stack.
    const { data: existing, error: lookupError } = await supabase
      .from("price_alerts")
      .select("id")
      .eq("email", email)
      .eq("active", true)
      .limit(100);

    if (lookupError) {
      throw new Error("Could not check existing alert subscriptions.");
    }

    const stackKey = JSON.stringify(
      workloads
        .map((item) => {
          const workload = item as Record<string, string>;
          return {
            provider: workload.provider,
            modelId: workload.modelId,
            taskType: workload.taskType,
          };
        })
        .sort((a, b) =>
          `${a.provider}:${a.modelId}:${a.taskType}`.localeCompare(
            `${b.provider}:${b.modelId}:${b.taskType}`
          )
        )
    );

    for (const row of existing ?? []) {
      const { data: existingAlert, error } = await supabase
        .from("price_alerts")
        .select("workloads")
        .eq("id", row.id)
        .single();

      if (error) continue;

      const existingStack = JSON.stringify(
        (existingAlert.workloads ?? [])
          .map((item: Record<string, string>) => ({
            provider: item.provider,
            modelId: item.modelId,
            taskType: item.taskType,
          }))
          .sort((a: Record<string, string>, b: Record<string, string>) =>
            `${a.provider}:${a.modelId}:${a.taskType}`.localeCompare(
              `${b.provider}:${b.modelId}:${b.taskType}`
            )
          )
      );

      if (existingStack === stackKey) {
        return NextResponse.json({
          success: true,
          message: "You're already subscribed to alerts for this stack.",
        });
      }
    }

    const { error: insertError } = await supabase
      .from("price_alerts")
      .insert({
        email,
        workloads,
        monthly_savings: monthlySavings,
        report_id: reportId,
        active: true,
      });

    if (insertError) {
      console.error("PRICE_ALERT_INSERT_ERROR:", insertError.message);
      throw new Error("Could not save price alert.");
    }

    return NextResponse.json(
      {
        success: true,
        message: "You're subscribed! We'll keep your stack on the alert list.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("PRICE_ALERT_ERROR:", error);

    return NextResponse.json(
      { error: "Could not save your alert. Please try again." },
      { status: 500 }
    );
  }
}
