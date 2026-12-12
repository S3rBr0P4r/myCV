import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const launchPath = resolve(frontendDir, '../backend/src/Properties/launchSettings.json');
const { profiles } = JSON.parse(readFileSync(launchPath, 'utf8'));
const backendPort = new URL(profiles.Backend.applicationUrl).port;

execSync(`npx kill-port 5173 ${backendPort}`, { cwd: frontendDir, stdio: 'inherit' });
