import { buildResendEmail, validateContactPayload } from '../src/lib/contact';

const DEFAULT_FROM = 'MeperFolio <contacto@mepersoft.app>';
const DEFAULT_TO = 'santiago.villabona.aponte@gmail.com';
const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function isAllowedOrigin(origin: string): boolean {
  const custom = process.env.CONTACT_ALLOWED_ORIGIN?.trim();
  if (custom && origin === custom) return true;
  if (origin === 'https://folio.mepersoft.app') return true;
  try {
    const url = new URL(origin);
    if (url.protocol === 'https:' && url.hostname.endsWith('.vercel.app')) return true;
    if (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin');
  if (origin && !isAllowedOrigin(origin)) {
    return json(403, { ok: false, error: 'forbidden_origin' });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { ok: false, error: 'invalid_json' });
  }

  const result = validateContactPayload(body);
  if (!result.ok) {
    return json(400, { ok: false, error: result.code });
  }

  if (result.spam) {
    return json(200, { ok: true });
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return json(503, { ok: false, error: 'not_configured' });
  }

  const from = process.env.CONTACT_FROM?.trim() || DEFAULT_FROM;
  const to = process.env.CONTACT_TO?.trim() || DEFAULT_TO;
  const payload = buildResendEmail(result.data, { from, to });

  try {
    const upstream = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!upstream.ok) {
      return json(502, { ok: false, error: 'delivery_failed' });
    }

    return json(200, { ok: true });
  } catch {
    return json(502, { ok: false, error: 'delivery_failed' });
  }
}
