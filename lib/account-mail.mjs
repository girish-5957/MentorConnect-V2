import nodemailer from "nodemailer";
import { check } from "./actions.mjs";

// Free Render web services block outbound SMTP. Use HTTPS when explicitly configured.
export function mailConfigured(env = process.env) {
  if (env.RESEND_API_KEY) return Boolean(env.EMAIL_FROM);
  return Boolean(env.EMAIL_USER && env.EMAIL_PASS);
}

export function recoveryOrigin(env = process.env) {
  const value = env.NEXT_PUBLIC_HOST || env.RENDER_EXTERNAL_URL;
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    (url.protocol !== "https:" &&
      !(local && url.protocol === "http:" && !env.RENDER_EXTERNAL_URL))
  )
    return null;
  return url.origin;
}

export async function sendAccountMail(
  { to, subject, text },
  env = process.env,
  request = fetch,
) {
  check(
    mailConfigured(env),
    "Email delivery is unavailable. Contact your coordinator.",
  );
  if (env.RESEND_API_KEY) {
    const response = await request("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    // Provider errors can include account information. Keep them out of API responses and logs.
    if (!response.ok) throw new Error("Account email delivery failed");
    return;
  }
  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user: env.EMAIL_USER, pass: env.EMAIL_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  await transport.sendMail({ from: env.EMAIL_USER, to, subject, text });
}
