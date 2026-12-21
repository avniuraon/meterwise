
import { Resend } from "resend";

interface SendReportEmailOptions {
  to: string;
  reportUrl: string;
}

export async function sendReportEmail({
  to,
  reportUrl,
}: SendReportEmailOptions) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !fromEmail) {
    throw new Error("Email service environment variables are missing.");
  }

  if (!to || !to.includes("@")) {
    throw new Error("A valid recipient email is required.");
  }

  let parsedUrl: URL;

  try {
    parsedUrl = new URL(reportUrl);
  } catch {
    throw new Error("Invalid report URL.");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Invalid report URL protocol.");
  }

  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send({
    from: fromEmail,
    to,
    subject: "Your Meterwise AI Cost Report",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; color: #0f172a;">
        <h1>Your Meterwise report is ready</h1>
        <p>Thanks for using Meterwise to analyze your AI workload costs.</p>
        <p>Your public cost report is ready to view:</p>
        <p>
          <a href="${parsedUrl.toString()}"
             style="display:inline-block;padding:12px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:8px;">
            View my cost report
          </a>
        </p>
        <p style="color:#64748b;font-size:13px;">
          Your report link is public. Do not share it if you don't want others
          to see the workload and savings information included in it.
        </p>
        <p>— The Meterwise Team</p>
      </div>
    `,
    text: `Your Meterwise report is ready.

View your report: ${parsedUrl.toString()}

Your report link is public.`,
  });

  if (error) {
    console.error("RESEND_EMAIL_ERROR:", error);
    throw new Error("Could not send report email.");
  }

  return data;
}
