#!/usr/bin/env node
/**
 * aucklandia.com — Resend Newsletter Sender
 *
 * Sends either a single test email (`--test you@example.com`) or a full
 * Resend Audience broadcast (`--broadcast`) for the current NZT edition.
 *
 * Required env vars:
 *   RESEND_API_KEY       — Resend API key
 *   RESEND_AUDIENCE_ID   — Resend Audience ID (required for --broadcast)
 *   RESEND_FROM          — Verified sender (default: "aucklandia. <hello@mail.aucklandia.com>")
 *
 * Usage:
 *   node scripts/send-newsletter.mjs --dry-run
 *   node scripts/send-newsletter.mjs --test sam@example.com
 *   node scripts/send-newsletter.mjs --broadcast
 */

import { buildNewsletterPayload } from './build-newsletter.mjs';

const RESEND_API = 'https://api.resend.com';

function parseArgs(argv) {
  const args = { dryRun: false, broadcast: false, testEmail: '', edition: '', date: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--broadcast') args.broadcast = true;
    else if (a === '--test') args.testEmail = argv[++i] || '';
    else if (a === '--edition') args.edition = argv[++i] || '';
    else if (a === '--date') args.date = argv[++i] || '';
  }
  return args;
}

async function resendRequest(endpoint, { method = 'GET', apiKey, body } = {}) {
  const res = await fetch(`${RESEND_API}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': 'aucklandia-newsletter/1.0 (+https://aucklandia.com)'
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const msg = data?.message || data?.error || text || `HTTP ${res.status}`;
    throw new Error(`Resend API ${method} ${endpoint} failed (${res.status}): ${msg}`);
  }
  return data;
}

async function alreadyBroadcastedToday(apiKey, broadcastName) {
  const list = await resendRequest('/broadcasts', { method: 'GET', apiKey });
  const items = Array.isArray(list?.data) ? list.data : [];
  return items.find((b) => b?.name === broadcastName && b?.status !== 'draft');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const from = process.env.RESEND_FROM || 'aucklandia. <hello@mail.aucklandia.com>';
  const payload = buildNewsletterPayload({
    dateIso: args.date,
    edition: args.edition,
    unsubscribeUrl: args.broadcast ? '{{{RESEND_UNSUBSCRIBE_URL}}}' : 'https://aucklandia.com/#newsletter'
  });

  if (args.dryRun) {
    console.log(JSON.stringify({
      mode: args.broadcast ? 'broadcast' : (args.testEmail ? 'test' : 'dry-run'),
      from,
      nzDate: payload.nzDate,
      edition: payload.edition,
      subject: payload.subject,
      previewText: payload.previewText,
      htmlBytes: payload.html.length,
      textBytes: payload.text.length
    }, null, 2));
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is required (pass --dry-run to preview without sending).');
  }

  if (args.testEmail) {
    const res = await resendRequest('/emails', {
      method: 'POST',
      apiKey,
      body: {
        from,
        to: [args.testEmail],
        subject: `[TEST] ${payload.subject}`,
        html: payload.html,
        text: payload.text
      }
    });
    console.log(`Sent test newsletter to ${args.testEmail} (id: ${res?.id || 'ok'})`);
    return;
  }

  if (args.broadcast) {
    const segmentId = process.env.RESEND_SEGMENT_ID || process.env.RESEND_AUDIENCE_ID;
    if (!segmentId) {
      throw new Error('RESEND_SEGMENT_ID (or RESEND_AUDIENCE_ID) is required for --broadcast.');
    }

    const broadcastName = `aucklandia-${payload.nzDate}-${payload.edition}`;
    const existing = await alreadyBroadcastedToday(apiKey, broadcastName);
    if (existing) {
      console.log(`Broadcast ${broadcastName} already exists (id: ${existing.id}, status: ${existing.status}) — skipping duplicate send.`);
      return;
    }

    const created = await resendRequest('/broadcasts', {
      method: 'POST',
      apiKey,
      body: {
        segment_id: segmentId,
        from,
        name: broadcastName,
        subject: payload.subject,
        html: payload.html,
        text: payload.text
      }
    });

    const broadcastId = created?.id;
    if (!broadcastId) {
      throw new Error('Resend did not return a broadcast id');
    }

    await resendRequest(`/broadcasts/${encodeURIComponent(broadcastId)}/send`, {
      method: 'POST',
      apiKey,
      body: {}
    });

    console.log(`Broadcast ${broadcastName} sent successfully (id: ${broadcastId}).`);
    return;
  }

  console.log('Specify --dry-run, --test <email>, or --broadcast.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
