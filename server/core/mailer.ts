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
