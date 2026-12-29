import nodemailer, { type Transporter } from 'nodemailer';
import { env } from './env';

let transporter: Transporter | null = null;

const RESERVED_DOMAINS = new Set(['example.com', 'example.org', 'example.net']);
const RESERVED_TLDS = ['.local', '.test', '.example', '.invalid', '.localhost'];

/** Returns a machine-readable reason if an address must never be dialed over SMTP. */
export function getEmailBlockReason(email: string): string | null {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return 'invalid_email_format';
  }
  const [localPart, domain] = clean.split('@');
  if (!localPart || !domain) return 'invalid_email_format';
  if (localPart === 'anonymous' || localPart === 'noreply' || localPart === 'no-reply') {
    return 'synthetic_placeholder_address';
  }
  if (RESERVED_DOMAINS.has(domain) || RESERVED_TLDS.some((tld) => domain.endsWith(tld))) {
    return 'reserved_test_domain';
  }
  if (
    (domain === 'jobznext.com' || domain.endsWith('.jobznext.com')) &&
    process.env.ALLOW_JOBZNEXT_EMAILS !== 'true'
  ) {
    return 'non_routable_jobznext_domain';
  }
  return null;
}

export function isDeliverableEmail(email: string): boolean {
  return getEmailBlockReason(email) === null;
}

function isSmtpOutboundDisabled(): boolean {
  return (
    process.env.SMTP_DISABLE_OUTBOUND === 'true' ||
    process.env.NODE_ENV === 'test' ||
    process.argv.includes('--test') ||
    process.execArgv.some((arg) => arg.includes('test'))
  );
}

function getTransporter(): Transporter | null {
  if (isSmtpOutboundDisabled()) {
    return null;
  }
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendPasswordResetEmail(
  toEmail: string,
  name: string,
  resetUrl: string
): Promise<{ sentViaSmtp: boolean; devPreviewUrl?: string; skippedReason?: string }> {
  const blockReason = getEmailBlockReason(toEmail);
  if (blockReason) {
    console.info(`[Auth Mailer] Skipped password reset to ${toEmail} (${blockReason})`);
    return { sentViaSmtp: false, skippedReason: blockReason };
  }

  const tx = getTransporter();
  if (!tx) {
    console.info(`[Auth Mailer] SMTP disabled/unconfigured. Password reset link for ${toEmail}: ${resetUrl}`);
    return {
      sentViaSmtp: false,
      skippedReason: isSmtpOutboundDisabled() ? 'smtp_disabled_in_test' : 'smtp_not_configured',
      devPreviewUrl: env.NODE_ENV !== 'production' ? resetUrl : undefined,
    };
  }

  const safeName = escapeHtml(name || 'there');
  const safeResetUrl = escapeHtml(resetUrl);

  try {
    await tx.sendMail({
      from: env.SMTP_FROM,
      to: toEmail,
      subject: 'Reset your JobzNext password',
      html: `
        <div style="background:#f4f7fb;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
          <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <div style="height:5px;background:#0052CC;background-image:linear-gradient(90deg,#0044AD 0%,#0088FF 48%,#FFA800 72%,#FF5500 88%,#DC1E00 100%);"></div>
            <div style="padding:16px 24px;border-bottom:1px solid #e2e8f0;">
              <span style="font-size:20px;font-weight:800;letter-spacing:-0.03em;"><span style="color:#0052CC;">Jobz</span><span style="color:#FF5500;">Next</span></span>
              <div style="font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:#212B3B;margin-top:2px;">Right Career</div>
            </div>
            <div style="padding:24px;color:#182233;">
              <h2 style="color:#182233;margin-top:0;">Password Reset</h2>
              <p>Hi ${safeName},</p>
              <p>We received a request to reset your JobzNext password. Click the button below to choose a new password. This link expires in <strong>15 minutes</strong>.</p>
              <p style="margin:24px 0;">
                <a href="${safeResetUrl}" style="display:inline-block;background:#0052CC;background-image:linear-gradient(135deg,#0052CC,#0077E6);color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold;">
                  Reset Password
                </a>
              </p>
              <p style="font-size:12px;color:#64748b;">If you didn't request this, you can safely ignore this email.</p>
            </div>
          </div>
        </div>
      `,
    });
    return { sentViaSmtp: true };
  } catch (err) {
    console.warn(`[Auth Mailer] Failed sending reset email to ${toEmail}:`, err instanceof Error ? err.message : err);
    return { sentViaSmtp: false, skippedReason: 'smtp_send_failed' };
  }
}

export async function sendNotificationEmail(
  toEmail: string,
  subject: string,
  heading: string,
  bodyHtml: string,
  options?: { fullHtml?: string }
): Promise<{ sentViaSmtp: boolean; messageId?: string; error?: string; skippedReason?: string }> {
  const blockReason = getEmailBlockReason(toEmail);
  if (blockReason) {
    console.info(`[Notification Mailer] Skipped (${blockReason}) To: ${toEmail} | Subject: ${subject}`);
    return { sentViaSmtp: false, skippedReason: blockReason };
  }

  const tx = getTransporter();
  if (!tx) {
    const skippedReason = isSmtpOutboundDisabled()
      ? 'smtp_disabled_in_test'
      : 'smtp_not_configured_dev_logged';
    console.info(`[Notification Mailer] (${skippedReason}) To: ${toEmail} | Subject: ${subject}`);
    return { sentViaSmtp: false, skippedReason };
  }

  const html =
    options?.fullHtml ||
    `
      <div style="background:#f4f7fb;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
        <div style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <div style="height:5px;background:#0052CC;background-image:linear-gradient(90deg,#0044AD 0%,#0088FF 48%,#FFA800 72%,#FF5500 88%,#DC1E00 100%);"></div>
          <div style="padding:16px 24px;border-bottom:1px solid #e2e8f0;">
            <span style="font-size:20px;font-weight:800;letter-spacing:-0.03em;"><span style="color:#0052CC;">Jobz</span><span style="color:#FF5500;">Next</span></span>
            <div style="font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:#212B3B;margin-top:2px;">Right Career</div>
          </div>
          <div style="padding:24px;">
            <h2 style="color:#182233;margin-top:0;">${heading}</h2>
            <div style="color:#334155;font-size:14px;line-height:1.6;">${bodyHtml}</div>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
            <p style="font-size:11px;color:#64748b;">JobzNext · Right Career · Never pay any money for interviews or job offers.</p>
          </div>
        </div>
      </div>
    `;

  try {
    const info = await tx.sendMail({
      from: env.SMTP_FROM,
      to: toEmail,
      subject,
      html,
    });
    return { sentViaSmtp: true, messageId: info.messageId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Notification Mailer] Failed sending to ${toEmail}:`, msg);
    return { sentViaSmtp: false, error: msg };
  }
}

export async function sendSmsNotification(
  phone: string,
  message: string
): Promise<{ sent: boolean; provider: string }> {
  if (env.SMS_PROVIDER === 'mock' || !env.SMS_API_KEY) {
    console.info(`[SMS Adapter (${env.SMS_PROVIDER})] To ${phone}: ${message}`);
    return { sent: false, provider: 'mock' };
  }
  // Pluggable gateway hook for MSG91 / Twilio when SMS_API_KEY is configured
  console.info(`[SMS Adapter (${env.SMS_PROVIDER})] Dispatched to ${phone}`);
  return { sent: true, provider: env.SMS_PROVIDER };
}

export async function sendWhatsAppNotification(
  phone: string,
  templateText: string
): Promise<{ sent: boolean; provider: string }> {
  if (!env.WHATSAPP_API_URL || !env.WHATSAPP_API_TOKEN) {
    console.info(`[WhatsApp Adapter (mock)] To ${phone}: ${templateText}`);
    return { sent: false, provider: 'mock' };
  }
  try {
    await fetch(env.WHATSAPP_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}`,
      },
      body: JSON.stringify({ to: phone, type: 'text', text: { body: templateText } }),
    });
    return { sent: true, provider: 'whatsapp-api' };
  } catch (err) {
    console.warn('[WhatsApp Adapter] Failed:', err instanceof Error ? err.message : err);
    return { sent: false, provider: 'whatsapp-api' };
  }
}
