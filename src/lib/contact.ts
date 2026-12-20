export const CONTACT_TYPES = ['app', 'web', 'hire', 'other'] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];

export interface ContactPayload {
  name: string;
  email: string;
  projectType?: string;
  message: string;
  locale?: string;
  website?: string;
}

export interface ValidatedContact {
  name: string;
  email: string;
  projectType: ContactType;
  message: string;
  locale: 'es' | 'en';
}

export type ContactValidationResult =
  | { ok: true; spam: true }
  | { ok: true; spam?: false; data: ValidatedContact }
  | {
      ok: false;
      code: 'invalid_json' | 'invalid_name' | 'invalid_email' | 'invalid_message';
    };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const TYPE_LABELS: Record<'es' | 'en', Record<ContactType, string>> = {
  es: {
    app: 'App / SaaS',
    web: 'Sitio web',
    hire: 'Oportunidad laboral',
    other: 'Otro',
  },
  en: {
    app: 'App / SaaS',
    web: 'Website',
    hire: 'Job opportunity',
    other: 'Other',
  },
};

export function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function isContactType(value: unknown): value is ContactType {
  return typeof value === 'string' && (CONTACT_TYPES as readonly string[]).includes(value);
}

export function validateContactPayload(raw: unknown): ContactValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, code: 'invalid_json' };
  }

  const record = raw as Record<string, unknown>;
  const honeypot = typeof record.website === 'string' ? record.website.trim() : '';
  if (honeypot.length > 0) {
    return { ok: true, spam: true };
  }

  const name = typeof record.name === 'string' ? stripHeaderBreaks(record.name) : '';
  if (name.length < 2 || name.length > 80) {
    return { ok: false, code: 'invalid_name' };
  }

  const email = typeof record.email === 'string' ? stripHeaderBreaks(record.email) : '';
  if (email.length > 120 || !EMAIL_RE.test(email)) {
    return { ok: false, code: 'invalid_email' };
  }

  const message = typeof record.message === 'string' ? record.message.trim() : '';
  if (message.length < 10 || message.length > 2000) {
    return { ok: false, code: 'invalid_message' };
  }

  const projectType: ContactType = isContactType(record.projectType) ? record.projectType : 'app';
  const locale: 'es' | 'en' = record.locale === 'en' ? 'en' : 'es';

  return {
    ok: true,
    data: {
      name,
      email,
      projectType,
      message,
      locale,
    },
  };
}

export interface ResendEmailPayload {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
  html: string;
}

export function buildResendEmail(
  data: ValidatedContact,
  config: { from: string; to: string },
): ResendEmailPayload {
  const safeName = stripHeaderBreaks(data.name);
  const safeEmail = stripHeaderBreaks(data.email);
  const typeLabel = TYPE_LABELS[data.locale][data.projectType];
  const subject = `[MeperFolio] ${typeLabel} — ${safeName}`;

  const text = [
    `Nuevo mensaje desde MeperFolio (${data.locale.toUpperCase()})`,
    '',
    `Nombre: ${safeName}`,
    `Correo: ${safeEmail}`,
    `Tipo: ${typeLabel}`,
    '',
    'Mensaje:',
    data.message,
  ].join('\n');

  const safeMessageHtml = escapeHtml(data.message).replaceAll('\n', '<br />');
  const html = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; line-height: 1.5; max-width: 560px;">
  <h2 style="margin: 0 0 12px; font-size: 18px;">Nuevo mensaje desde MeperFolio</h2>
  <table style="border-collapse: collapse; margin-bottom: 16px; font-size: 14px;">
    <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Nombre</td><td style="padding: 4px 0;"><strong>${escapeHtml(safeName)}</strong></td></tr>
    <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Correo</td><td style="padding: 4px 0;"><a href="mailto:${escapeHtml(safeEmail)}">${escapeHtml(safeEmail)}</a></td></tr>
    <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Tipo</td><td style="padding: 4px 0;">${escapeHtml(typeLabel)}</td></tr>
    <tr><td style="padding: 4px 12px 4px 0; color: #6b7280;">Idioma</td><td style="padding: 4px 0;">${data.locale.toUpperCase()}</td></tr>
  </table>
  <div style="padding: 14px 16px; border: 1px solid #e5e7eb; border-radius: 8px; background: #f9fafb; font-size: 14px;">
    ${safeMessageHtml}
  </div>
</div>`.trim();

  return {
    from: config.from,
    to: [config.to],
    reply_to: safeEmail,
    subject,
    text,
    html,
  };
}
