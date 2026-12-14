/**
 * aucklandia-cron-trigger — Cloudflare Worker Cron Dispatcher
 *
 * Bypasses GitHub Actions' unreliable built-in `schedule` trigger by dispatching
 * `curate-aucklandia.yml` via GitHub's `workflow_dispatch` REST API every
 * Monday and Thursday (NZT), using just 2 of the 5 Free Tier Cron Trigger slots
 * with a built-in +1 hour idempotent backup check.
 *
 * Required secret binding:
 *   GITHUB_TOKEN — fine-grained GitHub PAT scoped ONLY to frasay/aucklandia
 *                  with Repository permission: Actions (Read and write).
 */

const GITHUB_API = 'https://api.github.com';
const RECENT_WINDOW_MS = 3 * 60 * 60 * 1000; // 3 hours covers both primary + 1h backup

function getNzDateIso(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-NZ', {
    timeZone: 'Pacific/Auckland',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return y && m && d ? `${y}-${m}-${d}` : now.toISOString().slice(0, 10);
}

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'aucklandia-cron-trigger/1.0 (+https://aucklandia.com)'
  };
}

async function hasRecentActiveOrSucceededRun(owner, repo, workflow, token, nowMs) {
  const url = `${GITHUB_API}/repos/${owner}/${repo}/actions/workflows/${encodeURIComponent(workflow)}/runs?per_page=3`;
  const res = await fetch(url, { headers: githubHeaders(token) });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`GitHub runs check failed with HTTP ${res.status}`);
  }
  const data = await res.json();
  const runs = Array.isArray(data?.workflow_runs) ? data.workflow_runs : [];

  for (const run of runs) {
    const createdMs = Date.parse(run.created_at || '');
    if (!Number.isFinite(createdMs) || nowMs - createdMs > RECENT_WINDOW_MS) continue;
    const active = run.status === 'queued' || run.status === 'in_progress' || run.status === 'waiting';
    const succeeded = run.status === 'completed' && run.conclusion === 'success';
    if (active || succeeded) {
      return {
        skip: true,
        runId: run.id,
        status: run.status,
        conclusion: run.conclusion || null,
        createdAt: run.created_at
      };
    }
  }
  return { skip: false };
}

async function dispatchWorkflow(owner, repo, workflow, ref, token) {
  const url = `${GITHUB_API}/repos/${owner}/${repo}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      ref,
      inputs: { publish_mode: 'direct' }
    })
  });

  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.message) errMsg = `HTTP ${res.status}: ${errJson.message}`;
    } catch {
      await res.body?.cancel();
    }
    throw new Error(`GitHub workflow_dispatch failed (${errMsg})`);
  }

  await res.body?.cancel();
  return res.status;
}

export default {
  async scheduled(controller, env) {
    const now = new Date();
    const nzDate = getNzDateIso(now);
    const owner = env.GITHUB_OWNER || 'frasay';
    const repo = env.GITHUB_REPO || 'aucklandia';
    const workflow = env.GITHUB_WORKFLOW || 'curate-aucklandia.yml';
    const ref = env.GITHUB_REF || 'main';

    if (!env.GITHUB_TOKEN) {
      console.error(JSON.stringify({
        event: 'missing_secret',
        message: 'GITHUB_TOKEN secret is not configured on aucklandia-cron-trigger',
        cron: controller.cron,
        nzDate
      }));
      throw new Error('GITHUB_TOKEN secret is not configured');
    }

    const recent = await hasRecentActiveOrSucceededRun(owner, repo, workflow, env.GITHUB_TOKEN, now.getTime());
    if (recent.skip) {
      console.log(JSON.stringify({
        event: 'skip_already_ran',
        cron: controller.cron,
        nzDate,
        runId: recent.runId,
        status: recent.status,
        conclusion: recent.conclusion,
        createdAt: recent.createdAt
      }));
      return;
    }

    const status = await dispatchWorkflow(owner, repo, workflow, ref, env.GITHUB_TOKEN);
    console.log(JSON.stringify({
      event: 'workflow_dispatched',
      cron: controller.cron,
      nzDate,
      repo: `${owner}/${repo}`,
      workflow,
      ref,
      httpStatus: status
    }));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }
    if (url.pathname !== '/' && url.pathname !== '/health') {
      return Response.json({ error: 'Not found' }, { status: 404 });
    }
    return Response.json({
      service: 'aucklandia-cron-trigger',
      status: 'ok',
      target: `${env.GITHUB_OWNER || 'frasay'}/${env.GITHUB_REPO || 'aucklandia'}@${env.GITHUB_REF || 'main'}`,
      workflow: env.GITHUB_WORKFLOW || 'curate-aucklandia.yml',
      tokenConfigured: Boolean(env.GITHUB_TOKEN),
      nzDate: getNzDateIso()
    });
  }
};
