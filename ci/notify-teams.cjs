// Notificación simple a Teams (incoming webhook). Uso: node ci/notify-teams.cjs --status failure
const status = process.argv[process.argv.indexOf('--status') + 1] || 'unknown';
const url = process.env.TEAMS_WEBHOOK;
if (!url) {
  console.log('TEAMS_WEBHOOK no configurado, se omite la notificación');
  process.exit(0);
}

const icon = { failure: '❌', fixed: '✅', success: '✅' }[status] || 'ℹ️';
const text = `${icon} ${process.env.JOB_NAME} #${process.env.BUILD_NUMBER} (${process.env.BRANCH_NAME}): ${status}\n${process.env.BUILD_URL}`;

fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ text }),
}).then((r) => console.log(`Teams: HTTP ${r.status}`));
