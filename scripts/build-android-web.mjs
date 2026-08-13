import { spawnSync } from 'node:child_process';

const npmExecPath = process.env.npm_execpath;
const command = npmExecPath ? process.execPath : process.platform === 'win32' ? 'npm.cmd' : 'npm';
const args = npmExecPath ? [npmExecPath, 'run', 'build'] : ['run', 'build'];

const result = spawnSync(command, args, {
  stdio: 'inherit',
  shell: false,
  env: {
    ...process.env,
    ANDROID_APK_BUILD: '1',
    FETCH_KATRAIN_MODEL: '1',
  },
});

if (typeof result.status === 'number') {
  process.exitCode = result.status;
} else if (result.error) {
  console.error(result.error);
  process.exitCode = 1;
}
