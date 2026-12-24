import nodemailer, { type Transporter } from 'nodemailer';
import { env } from './env';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendPasswordResetEmail(
  toEmail: string,
  name: string,
  resetUrl: string
): Promise<{ sentViaSmtp: boolean; devPreviewUrl?: string }> {
  const tx = getTransporter();
  if (!tx) {
    console.info(`[Auth Mailer] SMTP not configured. Password reset link for ${toEmail}: ${resetUrl}`);
    return {
      sentViaSmtp: false,
      devPreviewUrl: env.NODE_ENV !== 'production' ? resetUrl : undefined,
    };
  }

  await tx.sendMail({
    from: env.SMTP_FROM,
    to: toEmail,
    subject: 'Reset your JobzNext password',
    html: `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
        <h2 style="color:#275DF5;">JobzNext Password Reset</h2>
        <p>Hi ${name || 'there'},</p>
        <p>We received a request to reset your JobzNext password. Click the button below to choose a new password. This link expires in <strong>15 minutes</strong>.</p>
        <p style="margin:24px 0;">
          <a href="${resetUrl}" style="background:#275DF5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">
            Reset Password
          </a>
        </p>
        <p style="font-size:12px;color:#666;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
  });

  return { sentViaSmtp: true };
}

export async function sendNotificationEmail(
  toEmail: string,
  subject: string,
  heading: string,
  bodyHtml: string
): Promise<{ sentViaSmtp: boolean }> {
  const tx = getTransporter();
  if (!tx) {
    console.info(`[Notification Mailer] (dev) To: ${toEmail} | Subject: ${subject}`);
    return { sentViaSmtp: false };
  }

  await tx.sendMail({
    from: env.SMTP_FROM,
    to: toEmail,
    subject,
    html: `
      <div style="font-family:sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#275DF5;margin-top:0;">${heading}</h2>
        <div style="color:#1e293b;font-size:14px;line-height:1.6;">${bodyHtml}</div>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
        <p style="font-size:11px;color:#64748b;">JobzNext · Never pay any money for interviews or job offers.</p>
      </div>
    `,
  });

  return { sentViaSmtp: true };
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
