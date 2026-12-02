import "server-only";
import nodemailer from "nodemailer";

/**
 * Email sender. If SMTP env vars are not configured (local dev),
 * emails are logged to the server console instead of failing.
 */
function getTransport() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT ?? 587),
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
  });
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<void> {
  const transport = getTransport();
  const from = process.env.EMAIL_FROM ?? "All India Meditac <no-reply@localhost>";

  if (!transport) {
    console.log(
      `\n[email:dev] To: ${opts.to}\nSubject: ${opts.subject}\n${opts.text ?? opts.html}\n`
    );
    return;
  }
  try {
    await transport.sendMail({ from, ...opts });
  } catch (err) {
    console.error("[email] send failed:", err);
  }
}

const APP_URL = () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

function layout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html><html><body style="margin:0;background:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;">
  <div style="max-width:560px;margin:24px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#0c4a6e,#0369a1,#0891b2);padding:28px 32px;">
      <h1 style="margin:0;color:#ffffff;font-size:20px;letter-spacing:.3px;">All India Meditac</h1>
      <p style="margin:4px 0 0;color:#bae6fd;font-size:12px;">Healthcare &amp; Surgical Supplies</p>
    </div>
    <div style="padding:32px;color:#0f172a;font-size:14px;line-height:1.7;">
      <h2 style="margin:0 0 12px;font-size:17px;">${title}</h2>
      ${bodyHtml}
    </div>
    <div style="padding:16px 32px;background:#f8fafc;color:#64748b;font-size:11px;">
      ALL INDIA MEDITAC ENTERPRISES PRIVATE LIMITED · This is an automated message.
    </div>
  </div></body></html>`;
}

export async function sendVerificationEmail(to: string, token: string) {
  const url = `${APP_URL()}/verify-email?token=${token}`;
  await sendEmail({
    to,
    subject: "Verify your email — All India Meditac",
    text: `Verify your email: ${url}`,
    html: layout(
      "Verify your email address",
      `<p>Welcome! Please confirm your email address to activate your account.</p>
       <p><a href="${url}" style="display:inline-block;background:#0369a1;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;">Verify Email</a></p>
       <p style="color:#64748b;font-size:12px;">This link expires in 24 hours. If you didn't create an account, ignore this email.</p>`
    ),
  });
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const url = `${APP_URL()}/reset-password?token=${token}`;
  await sendEmail({
    to,
    subject: "Reset your password — All India Meditac",
    text: `Reset your password: ${url}`,
    html: layout(
      "Reset your password",
      `<p>We received a request to reset your password.</p>
       <p><a href="${url}" style="display:inline-block;background:#0369a1;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;">Reset Password</a></p>
       <p style="color:#64748b;font-size:12px;">This link expires in 1 hour. If you didn't request this, you can safely ignore it.</p>`
    ),
  });
}

export async function sendOrderEmail(
  to: string,
  orderNumber: string,
  title: string,
  message: string
) {
  await sendEmail({
    to,
    subject: `${title} — Order ${orderNumber}`,
    text: `${title}: Order ${orderNumber}. ${message}`,
    html: layout(
      title,
      `<p>${message}</p>
       <p><a href="${APP_URL()}/account/orders" style="display:inline-block;background:#0369a1;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;">View Order</a></p>`
    ),
  });
}
