import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Walk upward from startDir to locate the pnpm workspace root
 * containing pnpm-workspace.yaml.
 */
function findWorkspaceRoot(startDir) {
  let currentDir = path.resolve(startDir);

  while (true) {
    const marker = path.join(currentDir, 'pnpm-workspace.yaml');
    if (fs.existsSync(marker)) {
      return currentDir;
    }

    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) {
      return null;
    }
    currentDir = parentDir;
  }
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = findWorkspaceRoot(scriptDir) ?? findWorkspaceRoot(process.cwd());

if (!workspaceRoot) {
  console.error('[eas-build-post-install] ERROR: Could not locate pnpm-workspace.yaml.');
  process.exit(1);
}

console.log(`[eas-build-post-install] Workspace root: ${workspaceRoot}`);
console.log('[eas-build-post-install] Building @califnco/shared...');

try {
  execSync('pnpm --filter @califnco/shared build', {
    cwd: workspaceRoot,
    stdio: 'inherit',
  });
} catch (error) {
  const exitCode = typeof error?.status === 'number' && error.status !== 0 ? error.status : 1;
  console.error('[eas-build-post-install] ERROR: Failed to build @califnco/shared.');
  process.exit(exitCode);
}

const distEntry = path.join(workspaceRoot, 'packages', 'shared', 'dist', 'index.js');
if (!fs.existsSync(distEntry) || fs.statSync(distEntry).size === 0) {
  console.error(
    `[eas-build-post-install] ERROR: Expected compiled output at ${distEntry}, but it was not found or is empty.`
  );
  process.exit(1);
}

console.log(`[eas-build-post-install] Verified compiled output: ${distEntry}`);

if (process.env.EAS_BUILD === 'true') {
  const missingPublicEnv = ['EXPO_PUBLIC_FIREBASE_API_KEY', 'EXPO_PUBLIC_FIREBASE_APP_ID'].filter(
    (key) => !process.env[key]
  );
  if (missingPublicEnv.length > 0) {
    console.warn(
      `[eas-build-post-install] WARNING: Missing ${missingPublicEnv.join(', ')} in EAS Build environment. ` +
        'Ensure these EXPO_PUBLIC_* variables are configured in EAS Environment Variables for the target build profile.'
    );
  }
}
