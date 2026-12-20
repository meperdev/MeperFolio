import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildResendEmail, escapeHtml, stripHeaderBreaks, validateContactPayload } from '../src/lib/contact';
import { POST } from '../api/contact';

const validBody = {
  name: 'Ana Pérez',
  email: 'ana@example.com',
  projectType: 'web',
  message: 'Necesito un sitio web rápido para mi estudio de arquitectura.',
  locale: 'es',
  website: '',
};

describe('contact helpers', () => {
  it('validates and normalizes a valid payload', () => {
    const result = validateContactPayload({
      ...validBody,
      name: '  Ana\r\nPérez  ',
      projectType: 'unknown',
      locale: 'fr',
    });
    expect(result.ok).toBe(true);
    if (result.ok && !result.spam) {
      expect(result.data.name).toBe('Ana Pérez');
      expect(result.data.projectType).toBe('app');
      expect(result.data.locale).toBe('es');
    }
  });

  it('flags non-empty honeypot as silent spam', () => {
    const result = validateContactPayload({ ...validBody, website: 'https://spam.example' });
    expect(result).toEqual({ ok: true, spam: true });
  });

  it('rejects invalid name, email, and short message', () => {
    expect(validateContactPayload(null)).toEqual({ ok: false, code: 'invalid_json' });
    expect(validateContactPayload({ ...validBody, name: 'A' })).toEqual({
      ok: false,
      code: 'invalid_name',
    });
    expect(validateContactPayload({ ...validBody, email: 'not-an-email' })).toEqual({
      ok: false,
      code: 'invalid_email',
    });
    expect(validateContactPayload({ ...validBody, message: 'Hola' })).toEqual({
      ok: false,
      code: 'invalid_message',
    });
  });

  it('strips header breaks and escapes HTML inside Resend email payload', () => {
    expect(stripHeaderBreaks('Line 1\r\nLine 2')).toBe('Line 1 Line 2');
    expect(escapeHtml('<script>"test" & \'x\'</script>')).toBe(
      '&lt;script&gt;&quot;test&quot; &amp; &#39;x&#39;&lt;/script&gt;',
    );
    const email = buildResendEmail(
      {
        name: 'Ana <Admin>',
        email: 'ana@example.com',
        projectType: 'hire',
        message: 'Line 1\n<b>bold</b>',
        locale: 'en',
      },
      { from: 'MeperFolio <contacto@mepersoft.app>', to: 'owner@example.com' },
    );
    expect(email.from).toBe('MeperFolio <contacto@mepersoft.app>');
    expect(email.to).toEqual(['owner@example.com']);
    expect(email.reply_to).toBe('ana@example.com');
    expect(email.subject).toBe('[MeperFolio] Job opportunity — Ana <Admin>');
    expect(email.html).toContain('&lt;b&gt;bold&lt;/b&gt;');
    expect(email.html).not.toContain('<b>bold</b>');
  });
});

describe('POST /api/contact', () => {
  const originalEnv = { ...process.env };
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env = { ...originalEnv, RESEND_API_KEY: 're_test_key' };
    fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  const makeRequest = (body: unknown, origin = 'https://folio.mepersoft.app'): Request =>
    new Request('https://folio.mepersoft.app/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });

  it('forwards valid submissions to Resend and returns 200', async () => {
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
    const sent = JSON.parse(String(init.body)) as { reply_to: string; to: string[] };
    expect(sent.reply_to).toBe('ana@example.com');
    expect(sent.to).toEqual(['santiago.villabona.aponte@gmail.com']);
  });

  it('returns silent 200 without calling Resend when honeypot is filled', async () => {
    const res = await POST(makeRequest({ ...validBody, website: 'bot.example' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 400 on invalid JSON or invalid email', async () => {
    const badJson = await POST(makeRequest('{broken'));
    expect(badJson.status).toBe(400);
    const badEmail = await POST(makeRequest({ ...validBody, email: 'invalid' }));
    expect(badEmail.status).toBe(400);
    expect(await badEmail.json()).toEqual({ ok: false, error: 'invalid_email' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 403 for disallowed origins', async () => {
    const res = await POST(makeRequest(validBody, 'https://evil.example'));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ ok: false, error: 'forbidden_origin' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 503 when RESEND_API_KEY is missing', async () => {
    delete process.env.RESEND_API_KEY;
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, error: 'not_configured' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 502 when Resend returns an error status', async () => {
    fetchMock.mockResolvedValueOnce(new Response('bad gateway', { status: 500 }));
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, error: 'delivery_failed' });
  });
});
