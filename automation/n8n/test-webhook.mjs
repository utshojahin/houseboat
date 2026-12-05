/**
 * Local synthetic test runner for the Phase 10 n8n webhook & NestJS brief-job intake.
 * Usage:
 *   node automation/n8n/test-webhook.mjs
 * Optional env:
 *   HOUSEBOAT_API_URL (default http://localhost:4000/api/v1)
 *   DEV_SEED_PASSWORD (default HouseBoatDev!2026)
 *   N8N_WEBHOOK_SECRET (default houseboat-local-dev-webhook-secret)
 */

const apiUrl = (process.env.HOUSEBOAT_API_URL || 'http://localhost:4000/api/v1').replace(/\/$/, '');
const password = process.env.DEV_SEED_PASSWORD || 'HouseBoatDev!2026';
const webhookSecret = process.env.N8N_WEBHOOK_SECRET || 'houseboat-local-dev-webhook-secret';

async function main() {
  const loginRes = await fetch(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'producer@houseboat.example', password }),
  });
  if (!loginRes.ok) {
    throw new Error(`Login failed with status ${loginRes.status}`);
  }
  const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

  const key = `synthetic-cli-${Date.now()}`;
  const submitBody = {
    sourceName: 'synthetic-brief-harbor-test.txt',
    briefText:
      'Synthetic production brief for a 45-second coastal logistics film with two cutdowns.',
    idempotencyKey: key,
  };

  const first = await fetch(`${apiUrl}/automation/brief-jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(submitBody),
  });
  const firstJson = await first.json();
  console.log('1) Submitted brief job:', first.status, firstJson.job?.id, 'duplicate:', firstJson.duplicate);

  const dup = await fetch(`${apiUrl}/automation/brief-jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(submitBody),
  });
  const dupJson = await dup.json();
  console.log('2) Duplicate check:', dup.status, dupJson.job?.id, 'duplicate:', dupJson.duplicate);

  const cb = await fetch(`${apiUrl}/automation/callbacks/brief-job`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-houseboat-webhook-secret': webhookSecret,
    },
    body: JSON.stringify({
      jobId: firstJson.job.id,
      status: 'COMPLETED',
      extractedData: { intakeVerified: true, synthetic: true },
    }),
  });
  const cbJson = await cb.json();
  console.log('3) Callback status:', cb.status, cbJson.job?.status);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
