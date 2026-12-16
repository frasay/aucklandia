/**
 * aucklandia-newsletter — Cloudflare Worker Subscribe Endpoint
 *
 * Verifies Cloudflare Turnstile + email format and adds subscribers to
 * your Resend Audience without exposing API keys in client-side JS.
 *
 * Required secrets:
 *   RESEND_API_KEY
 *   RESEND_AUDIENCE_ID
 *   TURNSTILE_SECRET_KEY
 */

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const RESEND_API = 'https://api.resend.com';

function corsHeaders(request, allowedOrigin) {
  const origin = request.headers.get('Origin') || '';
  const allow = origin === allowedOrigin || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')
    ? origin
    : allowedOrigin;
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers
    }
  });
}

async function verifyTurnstile(token, secret, ip) {
  const form = new URLSearchParams();
  form.set('secret', secret);
  form.set('response', token);
  if (ip) form.set('remoteip', ip);

  const res = await fetch(TURNSTILE_VERIFY_URL, {
    method: 'POST',
    body: form
  });
  if (!res.ok) return false;
  const data = await res.json();
  return Boolean(data?.success);
}

async function addResendContact(email, apiKey, segmentId) {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'User-Agent': 'aucklandia-newsletter-worker/1.0 (+https://aucklandia.com)'
  };

  // 1. Create or upsert contact in the unified Audience
  const contactRes = await fetch(`${RESEND_API}/contacts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email,
      unsubscribed: false
    })
  });

  if (!contactRes.ok && contactRes.status !== 409) {
    const errText = await contactRes.text();
    throw new Error(`Resend contact creation failed (${contactRes.status}): ${errText}`);
  }

  // 2. Add contact to the Aucklandia Newsletter Segment
  const segRes = await fetch(
    `${RESEND_API}/contacts/${encodeURIComponent(email)}/segments/${encodeURIComponent(segmentId)}`,
    {
      method: 'POST',
      headers
    }
  );

  if (!segRes.ok) {
    const errText = await segRes.text();
    throw new Error(`Resend segment add failed (${segRes.status}): ${errText}`);
  }
  return segRes.json();
}

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || 'https://aucklandia.com';
    const cors = corsHeaders(request, allowedOrigin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (request.method !== 'POST' || url.pathname !== '/subscribe') {
      return jsonResponse({ ok: false, error: 'Not found' }, 404, cors);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400, cors);
    }

    // Honeypot check
    if (body?.website) {
      return jsonResponse({ ok: true, message: 'Subscribed. Look out for Monday & Thursday editions.' }, 200, cors);
    }

    const email = String(body?.email || '').trim().toLowerCase();
    const token = String(body?.turnstile_token || '').trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return jsonResponse({ ok: false, error: 'Enter a valid email address.' }, 400, cors);
    }
    if (!token) {
      return jsonResponse({ ok: false, error: 'Complete the verification check to subscribe.' }, 400, cors);
    }

    const segmentId = env.RESEND_SEGMENT_ID || env.RESEND_AUDIENCE_ID;
    if (!env.RESEND_API_KEY || !segmentId || !env.TURNSTILE_SECRET_KEY) {
      console.error('Missing required worker secrets for aucklandia-newsletter');
      return jsonResponse({ ok: false, error: 'Newsletter service is not configured yet.' }, 503, cors);
    }

    const ip = request.headers.get('CF-Connecting-IP') || '';
    const verified = await verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip);
    if (!verified) {
      return jsonResponse({ ok: false, error: 'Verification check failed. Please try again.' }, 403, cors);
    }

    try {
      await addResendContact(email, env.RESEND_API_KEY, segmentId);
      return jsonResponse(
        { ok: true, message: 'Subscribed. Look out for Monday & Thursday editions.' },
        200,
        cors
      );
    } catch (err) {
      console.error(err);
      return jsonResponse({ ok: false, error: 'Could not complete subscription. Please try again.' }, 502, cors);
    }
  }
};
