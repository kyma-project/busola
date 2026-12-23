// Only JavaScript actions get the token for uploading artifacts, so the monitor is started from one.
const { spawn } = require('child_process');
const { globSync } = require('fs');
const path = require('path');

const [uploadScript] = globSync(
  path.join(
    process.env.RUNNER_WORKSPACE,
    '../_actions/actions/upload-artifact/*/dist/upload/index.js',
  ),
);

spawn('bash', [path.join(__dirname, 'monitor.sh')], {
  detached: true,
  stdio: 'ignore',
  env: { ...process.env, NODE: process.execPath, UPLOAD_SCRIPT: uploadScript },
}).unref();

console.log(`Monitor started, uploads with ${uploadScript}`);
