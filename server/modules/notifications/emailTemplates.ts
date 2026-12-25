import { env } from '../../core/env';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function appUrl(path = ''): string {
  const base = (env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  if (!path) return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface EmailTemplateContent {
  subject: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  preheader?: string;
  footerNote?: string;
}

export function renderEmailHtml(content: EmailTemplateContent): string {
  const ctaBlock =
    content.ctaLabel && content.ctaUrl
      ? `
        <div style="margin:24px 0 8px;">
          <a href="${escapeHtml(content.ctaUrl)}" style="display:inline-block;background:#0052CC;background-image:linear-gradient(135deg,#0052CC 0%,#0077E6 100%);color:#ffffff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700;font-size:14px;">
            ${escapeHtml(content.ctaLabel)}
          </a>
        </div>
      `
      : '';

  return `
    <!doctype html>
    <html>
      <body style="margin:0;padding:24px 12px;background:#f4f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#182233;">
        ${
          content.preheader
            ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(content.preheader)}</div>`
            : ''
        }
        <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <div style="height:5px;background:#0052CC;background-image:linear-gradient(90deg,#0044AD 0%,#0088FF 48%,#FFA800 72%,#FF5500 88%,#DC1E00 100%);"></div>
          <div style="padding:18px 24px;background:#ffffff;border-bottom:1px solid #e2e8f0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
              <tr>
                <td style="vertical-align:middle;">
                  <div style="font-size:22px;font-weight:800;letter-spacing:-0.03em;line-height:1.1;">
                    <span style="color:#0052CC;">Jobz</span><span style="color:#FF5500;">Next</span>
                  </div>
                  <div style="font-size:10px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:#212B3B;margin-top:3px;">
                    Right Career
                  </div>
                </td>
                <td style="text-align:right;vertical-align:middle;">
                  <span style="display:inline-block;background:#E6F0FF;color:#0052CC;font-size:11px;font-weight:700;padding:5px 11px;border-radius:999px;">
                    AP &amp; TS Verified
                  </span>
                </td>
              </tr>
            </table>
          </div>
          <div style="padding:24px;">
            <h2 style="margin:0 0 12px;font-size:19px;color:#182233;">${escapeHtml(content.heading)}</h2>
            <div style="font-size:14px;line-height:1.65;color:#334155;">
              ${content.bodyHtml}
            </div>
            ${ctaBlock}
          </div>
          <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 24px;font-size:11px;color:#64748b;line-height:1.5;">
            <p style="margin:0 0 6px;"><strong style="color:#182233;">Zero-Fee Safety:</strong> JobzNext never authorizes anyone to collect money for interviews, registration, or job offers.</p>
            <p style="margin:0;">
              ${escapeHtml(content.footerNote || 'Manage your email & notification preferences anytime in your account settings.')}
              · <a href="${escapeHtml(appUrl('/dashboard/settings'))}" style="color:#0052CC;text-decoration:none;font-weight:600;">Notification Settings</a>
            </p>
          </div>
        </div>
      </body>
    </html>
  `;
}

export const emailTemplates = {
  welcomeSeeker(name: string): EmailTemplateContent {
    const safeName = escapeHtml(name || 'there');
    return {
      subject: 'Welcome to JobzNext — Start applying to verified jobs!',
      heading: `Welcome aboard, ${safeName}!`,
      preheader: 'Complete your profile and upload your resume to get matched with top employers.',
      bodyHtml: `
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>Your JobzNext job seeker account is ready. Thousands of verified roles across Andhra Pradesh and Telangana await you.</p>
        <ul style="padding-left:18px;margin:12px 0;">
          <li>Complete your profile & skills for higher recruiter match scores</li>
          <li>Upload or build a bilingual ATS-friendly resume for free</li>
          <li>Create instant Job Alerts to receive openings first</li>
        </ul>
      `,
      ctaLabel: 'Complete My Profile',
      ctaUrl: appUrl('/dashboard/profile'),
    };
  },

  welcomeEmployer(name: string, companyName?: string): EmailTemplateContent {
    const safeName = escapeHtml(name || 'Partner');
    const safeComp = escapeHtml(companyName || 'your company');
    return {
      subject: 'Welcome to JobzNext Employer Portal — Verify & Post Jobs',
      heading: `Welcome to JobzNext Hiring, ${safeName}!`,
      preheader: 'Complete company verification and publish your first job opening.',
      bodyHtml: `
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>Your employer workspace for <strong>${safeComp}</strong> is active with starter credits.</p>
        <p><strong>Recommended next steps:</strong></p>
        <ul style="padding-left:18px;margin:12px 0;">
          <li>Add your GSTIN/CIN/PAN in Company Settings for a Verified Employer badge</li>
          <li>Post your first job opening or Walk-In drive</li>
          <li>Invite your recruitment team and manage applicants via ATS Kanban</li>
        </ul>
      `,
      ctaLabel: 'Open Employer Portal',
      ctaUrl: appUrl('/employer/company'),
    };
  },

  applicationSubmittedSeeker(
    seekerName: string,
    jobTitle: string,
    companyName: string,
    resumeName: string
  ): EmailTemplateContent {
    return {
      subject: `Application Submitted: ${jobTitle} at ${companyName}`,
      heading: 'Application Sent Successfully',
      preheader: `Your application for ${jobTitle} at ${companyName} has been submitted.`,
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(seekerName)}</strong>,</p>
        <p>Your application for <strong>${escapeHtml(jobTitle)}</strong> at <strong>${escapeHtml(companyName)}</strong> has been received.</p>
        <p style="background:#f1f5f9;padding:12px;border-radius:10px;font-size:13px;">
          <strong>Resume attached:</strong> ${escapeHtml(resumeName)}
        </p>
        <p>You can track live status updates (Viewed, Shortlisted, Interview) in your dashboard.</p>
      `,
      ctaLabel: 'Track My Applications',
      ctaUrl: appUrl('/dashboard/applications'),
    };
  },

  newApplicantEmployer(
    jobTitle: string,
    seekerName: string,
    matchScore: number,
    district?: string
  ): EmailTemplateContent {
    return {
      subject: `New Applicant: ${seekerName} applied for ${jobTitle}`,
      heading: `New Candidate Application (${matchScore}% Match)`,
      preheader: `${seekerName} just applied for ${jobTitle}.`,
      bodyHtml: `
        <p><strong>${escapeHtml(seekerName)}</strong>${district ? ` (${escapeHtml(district)})` : ''} has applied for <strong>${escapeHtml(jobTitle)}</strong>.</p>
        <p><strong>Match Score:</strong> <span style="color:#FF5500;font-weight:700;">${matchScore}%</span></p>
        <p>Review their resume, screening answers, and shortlist or schedule an interview directly from your ATS.</p>
      `,
      ctaLabel: 'Review Candidate',
      ctaUrl: appUrl('/employer/candidates'),
    };
  },

  applicationStatusUpdated(
    seekerName: string,
    jobTitle: string,
    companyName: string,
    status: string,
    notes?: string
  ): EmailTemplateContent {
    const labelMap: Record<string, string> = {
      viewed: 'Your application was viewed',
      shortlisted: 'Congratulations! You have been shortlisted',
      interview: 'Moved to Interview Stage',
      selected: 'Congratulations! You have been selected',
      rejected: 'Application status update',
      withdrawn: 'Application withdrawn',
    };
    const title = labelMap[status] || `Status updated to ${status}`;
    return {
      subject: `${title}: ${jobTitle} at ${companyName}`,
      heading: title,
      preheader: `Your application for ${jobTitle} at ${companyName} is now ${status}.`,
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(seekerName)}</strong>,</p>
        <p>Your application for <strong>${escapeHtml(jobTitle)}</strong> at <strong>${escapeHtml(companyName)}</strong> has been updated to: <strong style="text-transform:capitalize;">${escapeHtml(status)}</strong>.</p>
        ${notes ? `<p style="background:#f8fafc;border-left:3px solid #0052CC;padding:10px 12px;"><strong>Recruiter Note:</strong> ${escapeHtml(notes)}</p>` : ''}
      `,
      ctaLabel: 'View Application',
      ctaUrl: appUrl('/dashboard/applications'),
    };
  },

  applicationWithdrawnEmployer(seekerName: string, jobTitle: string): EmailTemplateContent {
    return {
      subject: `Application Withdrawn: ${seekerName} — ${jobTitle}`,
      heading: 'Candidate Withdrew Application',
      bodyHtml: `
        <p><strong>${escapeHtml(seekerName)}</strong> has withdrawn their application for <strong>${escapeHtml(jobTitle)}</strong>.</p>
      `,
      ctaLabel: 'Open ATS Pipeline',
      ctaUrl: appUrl('/employer/candidates'),
    };
  },

  interviewScheduledSeeker(params: {
    seekerName: string;
    jobTitle: string;
    companyName: string;
    mode: string;
    scheduledAt: string;
    locationOrLink: string;
    notes?: string;
  }): EmailTemplateContent {
    return {
      subject: `Interview Invitation: ${params.jobTitle} at ${params.companyName}`,
      heading: `Interview Scheduled for ${params.jobTitle}`,
      preheader: `${params.companyName} scheduled a ${params.mode} interview.`,
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(params.seekerName)}</strong>,</p>
        <p><strong>${escapeHtml(params.companyName)}</strong> has scheduled your interview for <strong>${escapeHtml(params.jobTitle)}</strong>.</p>
        <div style="background:#f1f5f9;padding:14px;border-radius:10px;margin:14px 0;font-size:13px;">
          <div><strong>Date & Time:</strong> ${escapeHtml(params.scheduledAt.replace('T', ' ').slice(0, 16))}</div>
          <div><strong>Mode:</strong> ${escapeHtml(params.mode)}</div>
          <div><strong>Location / Link:</strong> ${escapeHtml(params.locationOrLink)}</div>
          ${params.notes ? `<div><strong>Notes:</strong> ${escapeHtml(params.notes)}</div>` : ''}
        </div>
        <p>Please confirm your attendance from your Interviews dashboard.</p>
      `,
      ctaLabel: 'Confirm Interview',
      ctaUrl: appUrl('/dashboard/interviews'),
    };
  },

  interviewScheduledEmployer(params: {
    recruiterName: string;
    seekerName: string;
    jobTitle: string;
    mode: string;
    scheduledAt: string;
    locationOrLink: string;
  }): EmailTemplateContent {
    return {
      subject: `Interview Confirmed: ${params.seekerName} for ${params.jobTitle}`,
      heading: 'Interview Scheduled Successfully',
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(params.recruiterName)}</strong>,</p>
        <p>An interview has been scheduled with <strong>${escapeHtml(params.seekerName)}</strong> for <strong>${escapeHtml(params.jobTitle)}</strong>.</p>
        <p><strong>When:</strong> ${escapeHtml(params.scheduledAt.replace('T', ' ').slice(0, 16))} (${escapeHtml(params.mode)})<br/>
        <strong>Link / Venue:</strong> ${escapeHtml(params.locationOrLink)}</p>
      `,
      ctaLabel: 'Manage Interviews',
      ctaUrl: appUrl('/employer/interviews'),
    };
  },

  interviewUpdated(params: {
    recipientName: string;
    jobTitle: string;
    status: string;
    outcome?: string;
    scheduledAt?: string;
    isSeekerRecipient: boolean;
  }): EmailTemplateContent {
    return {
      subject: `Interview Update: ${params.jobTitle} (${params.status})`,
      heading: 'Interview Status Updated',
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(params.recipientName)}</strong>,</p>
        <p>The interview for <strong>${escapeHtml(params.jobTitle)}</strong> was updated to <strong>${escapeHtml(params.status)}</strong>${params.outcome && params.outcome !== 'pending' ? ` (Outcome: <strong>${escapeHtml(params.outcome)}</strong>)` : ''}.</p>
        ${params.scheduledAt ? `<p><strong>Scheduled Time:</strong> ${escapeHtml(params.scheduledAt.replace('T', ' ').slice(0, 16))}</p>` : ''}
      `,
      ctaLabel: 'View Interview Details',
      ctaUrl: appUrl(params.isSeekerRecipient ? '/dashboard/interviews' : '/employer/interviews'),
    };
  },

  jobLifecycleEmployer(params: {
    jobTitle: string;
    status: string;
    reason?: string;
    jobId?: string;
  }): EmailTemplateContent {
    const headings: Record<string, string> = {
      active: 'Your Job Posting is Live!',
      pending_review: 'Job Held for Moderation Review',
      rejected: 'Job Listing Rejected',
      closed: 'Job Listing Closed',
      paused: 'Job Listing Paused',
    };
    return {
      subject: `${headings[params.status] || 'Job Status Update'}: ${params.jobTitle}`,
      heading: headings[params.status] || 'Job Listing Updated',
      bodyHtml: `
        <p>Your job listing <strong>${escapeHtml(params.jobTitle)}</strong> is now <strong>${escapeHtml(params.status.replace('_', ' '))}</strong>.</p>
        ${params.reason ? `<p style="background:#fef2f2;border-left:3px solid #ef4444;padding:10px 12px;"><strong>Details:</strong> ${escapeHtml(params.reason)}</p>` : ''}
      `,
      ctaLabel: 'Manage My Jobs',
      ctaUrl: appUrl('/employer/jobs'),
    };
  },

  jobFlaggedAdmin(jobTitle: string, companyName: string, signals: string[]): EmailTemplateContent {
    return {
      subject: `[Moderation Alert] Flagged Job: ${jobTitle}`,
      heading: 'Job Flagged for Moderation Review',
      bodyHtml: `
        <p><strong>${escapeHtml(companyName)}</strong> posted <strong>${escapeHtml(jobTitle)}</strong>, which triggered automated safety signals:</p>
        <p style="color:#dc2626;font-weight:600;">${escapeHtml(signals.join(', ') || 'Manual review required')}</p>
      `,
      ctaLabel: 'Open Moderation Queue',
      ctaUrl: appUrl('/admin/moderation'),
    };
  },

  jobAlertMatch(params: {
    seekerName: string;
    jobTitle: string;
    companyName: string;
    district: string;
    jobId: string;
    reasonLabel?: string;
  }): EmailTemplateContent {
    return {
      subject: `Job Alert: ${params.jobTitle} at ${params.companyName} (${params.district})`,
      heading: `New Matching Job: ${params.jobTitle}`,
      preheader: `${params.companyName} is hiring in ${params.district}.`,
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(params.seekerName)}</strong>,</p>
        <p>${escapeHtml(params.reasonLabel || 'A new job matching your alert criteria was just published:')}</p>
        <div style="background:#f1f5f9;padding:14px;border-radius:10px;margin:12px 0;">
          <div style="font-weight:700;font-size:15px;">${escapeHtml(params.jobTitle)}</div>
          <div style="color:#475569;font-size:13px;margin-top:4px;">${escapeHtml(params.companyName)} · ${escapeHtml(params.district)}</div>
        </div>
      `,
      ctaLabel: 'View & Apply Now',
      ctaUrl: appUrl(`/jobs/${params.jobId}`),
    };
  },

  companyVerification(companyName: string, status: string, notes?: string): EmailTemplateContent {
    const label = status === 'approved' ? 'Approved & Verified' : status === 'needs_info' ? 'Additional Info Requested' : `Status: ${status}`;
    return {
      subject: `Company Verification Update (${label}): ${companyName}`,
      heading: `Company Verification: ${label}`,
      bodyHtml: `
        <p>The verification status for <strong>${escapeHtml(companyName)}</strong> has been updated to <strong>${escapeHtml(status)}</strong>.</p>
        ${notes ? `<p style="background:#f8fafc;border-left:3px solid #0052CC;padding:10px 12px;"><strong>Reviewer Notes:</strong> ${escapeHtml(notes)}</p>` : ''}
      `,
      ctaLabel: 'View Company Profile',
      ctaUrl: appUrl('/employer/company'),
    };
  },

  paymentReceipt(params: {
    companyName: string;
    planName: string;
    invoiceNumber: string;
    amountInr: number;
    gstInr: number;
    totalInr: number;
  }): EmailTemplateContent {
    return {
      subject: `Payment Receipt & GST Invoice ${params.invoiceNumber} — JobzNext`,
      heading: `Subscription Activated: ${params.planName}`,
      preheader: `Invoice ${params.invoiceNumber} for ₹${params.totalInr}`,
      bodyHtml: `
        <p>Thank you! Payment has been confirmed for <strong>${escapeHtml(params.companyName)}</strong>.</p>
        <div style="background:#f1f5f9;padding:14px;border-radius:10px;margin:14px 0;font-size:13px;">
          <div><strong>Invoice Number:</strong> ${escapeHtml(params.invoiceNumber)}</div>
          <div><strong>Plan:</strong> ${escapeHtml(params.planName)}</div>
          <div><strong>Base Amount:</strong> ₹${params.amountInr.toLocaleString('en-IN')}</div>
          <div><strong>GST:</strong> ₹${params.gstInr.toLocaleString('en-IN')}</div>
          <div style="margin-top:6px;font-size:15px;"><strong>Total Paid:</strong> ₹${params.totalInr.toLocaleString('en-IN')}</div>
        </div>
      `,
      ctaLabel: 'View Billing & Invoices',
      ctaUrl: appUrl('/employer/billing'),
    };
  },

  refundOrCancellation(params: {
    companyName: string;
    title: string;
    message: string;
    reason?: string;
    creditNoteNumber?: string;
  }): EmailTemplateContent {
    return {
      subject: `${params.title} — ${params.companyName}`,
      heading: params.title,
      bodyHtml: `
        <p>For <strong>${escapeHtml(params.companyName)}</strong>:</p>
        <p>${escapeHtml(params.message)}</p>
        ${params.creditNoteNumber ? `<p><strong>Credit Note #:</strong> ${escapeHtml(params.creditNoteNumber)}</p>` : ''}
        ${params.reason ? `<p><strong>Reason / Notes:</strong> ${escapeHtml(params.reason)}</p>` : ''}
      `,
      ctaLabel: 'Open Plans & Billing',
      ctaUrl: appUrl('/employer/billing'),
    };
  },

  supportTicketAck(ticketId: string, subject: string, category: string): EmailTemplateContent {
    return {
      subject: `[Ticket #${ticketId}] We received your request: ${subject}`,
      heading: 'Support Request Received',
      bodyHtml: `
        <p>Thank you for contacting JobzNext Trust & Support.</p>
        <p><strong>Ticket ID:</strong> ${escapeHtml(ticketId)}<br/>
        <strong>Category:</strong> ${escapeHtml(category)}<br/>
        <strong>Subject:</strong> ${escapeHtml(subject)}</p>
        <p>Our team will review your ticket and respond shortly.</p>
      `,
      ctaLabel: 'Help Centre',
      ctaUrl: appUrl('/help'),
    };
  },

  supportTicketReply(ticketId: string, subject: string, status: string, replyBody?: string): EmailTemplateContent {
    return {
      subject: `[Ticket #${ticketId}] Update: ${subject}`,
      heading: `Support Ticket Update (${status})`,
      bodyHtml: `
        <p>Your ticket <strong>#${escapeHtml(ticketId)}</strong> (${escapeHtml(subject)}) has a new update.</p>
        <p><strong>Status:</strong> ${escapeHtml(status)}</p>
        ${replyBody ? `<div style="background:#f1f5f9;padding:12px;border-radius:10px;margin-top:10px;">${escapeHtml(replyBody)}</div>` : ''}
      `,
      ctaLabel: 'Open Help Centre',
      ctaUrl: appUrl('/help'),
    };
  },

  securityAlert(name: string, heading: string, details: string, ctaPath = '/login'): EmailTemplateContent {
    return {
      subject: `JobzNext Security Alert: ${heading}`,
      heading,
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(name || 'User')}</strong>,</p>
        <p>${escapeHtml(details)}</p>
        <p style="font-size:12px;color:#64748b;">If you did not perform this action, please reset your password or contact support@jobznext.com immediately.</p>
      `,
      ctaLabel: 'Review Account Security',
      ctaUrl: appUrl(ctaPath),
    };
  },

  newMessage(recipientName: string, senderLabel: string, jobTitle: string, preview: string, linkPath: string): EmailTemplateContent {
    return {
      subject: `New Message from ${senderLabel}: ${jobTitle}`,
      heading: 'You have a new message on JobzNext',
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(recipientName)}</strong>,</p>
        <p><strong>${escapeHtml(senderLabel)}</strong> sent you a message regarding <strong>${escapeHtml(jobTitle)}</strong>:</p>
        <blockquote style="margin:12px 0;padding:12px 14px;background:#f8fafc;border-left:3px solid #0052CC;border-radius:6px;color:#1e293b;">
          ${escapeHtml(preview)}
        </blockquote>
      `,
      ctaLabel: 'Reply Now',
      ctaUrl: appUrl(linkPath),
    };
  },

  profileActivity(seekerName: string, companyName: string, actionLabel: string): EmailTemplateContent {
    return {
      subject: `${companyName} ${actionLabel} on JobzNext`,
      heading: 'Recruiter Activity on Your Profile',
      bodyHtml: `
        <p>Hi <strong>${escapeHtml(seekerName)}</strong>,</p>
        <p>A recruiter from <strong>${escapeHtml(companyName)}</strong> recently ${escapeHtml(actionLabel)}.</p>
        <p>Keeping your skills and availability updated helps you stand out to verified employers.</p>
      `,
      ctaLabel: 'View My Dashboard',
      ctaUrl: appUrl('/dashboard'),
    };
  },
};

