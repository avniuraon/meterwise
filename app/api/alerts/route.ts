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

    const rawEmail = (body as Record<string, unknown>).email;

    const email =
      typeof rawEmail === "string"
        ? rawEmail.trim().toLowerCase()
        : "";

    if (!isValidEmail(email) || email.length > 254) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const redisUrl = process.env.UPSTASH_REDIS_REST_URL
      ?.trim()
      .replace(/^["']|["']$/g, "")
      .replace(/\/+$/, "");

    const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

    if (!redisUrl || !redisToken) {
      throw new Error("Rate-limit service is not configured.");
    }

    const ipHash = createHash("sha256")
      .update(getClientIp(request))
      .digest("hex");

    const rateLimitKey = `meterwise:alerts:${ipHash}`;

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
      throw new Error("Rate-limit service failed.");
    }

    const redisData = await redisResponse.json();
    const count = Number(redisData?.[0]?.result);

    if (!Number.isFinite(count)) {
      throw new Error("Invalid rate-limit response.");
    }

    if (count > MAX_REQUESTS_PER_HOUR) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const { error } = await supabase
      .from("price_alerts")
      .upsert(
        { email },
        {
          onConflict: "email",
          ignoreDuplicates: true,
        }
      );

    if (error) {
      console.error("PRICE_ALERT_SAVE_ERROR:", error);
      throw new Error("Could not save alert.");
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "You're registered! We've saved your interest in AI price updates. Automated price notifications are not currently available.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("PRICE_ALERT_ERROR:", error);

    return NextResponse.json(
      {
        error: "Could not register your alert. Please try again.",
      },
      { status: 500 }
    );
  }
}