// Exécuter avec : node e2e/lot1-restart.mjs
// Copie isolée : aucune donnée ni sortie Next n'est écrite dans le projet.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const work = await mkdtemp(join(tmpdir(), 'pipeline-lot1-e2e-'));
const project = join(work, 'project');
let child;
let logs = '';
let interrupted = false;

async function stop() {
  const process = child;
  if (!process) return;
  child = undefined;
  if (process.exitCode !== null || process.signalCode !== null) {
    try { globalThis.process.kill(-process.pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
    return;
  }
  const exited = new Promise((resolveExit) => process.once('exit', resolveExit));
  try { globalThis.process.kill(-process.pid, 'SIGTERM'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
  await Promise.race([exited, sleep(5000)]);
  if (process.exitCode === null && process.signalCode === null) {
    try { globalThis.process.kill(-process.pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
    await exited;
  } else {
    // Le parent peut quitter avant ses descendants.
    try { globalThis.process.kill(-process.pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => { interrupted = true; if (child) child.kill('SIGTERM'); });
}

async function freePort() {
  const socket = net.createServer();
  await new Promise((ok, fail) => socket.once('error', fail).listen(0, '127.0.0.1', ok));
  const port = socket.address().port;
  await new Promise((ok, fail) => socket.close((error) => error ? fail(error) : ok()));
  return port;
}

async function start(dbPath) {
  const port = await freePort();
  logs = '';
  child = spawn(process.execPath, [join(project, 'node_modules/next/dist/bin/next'), 'dev', '--webpack', '--hostname', '127.0.0.1', '--port', String(port)], {
    cwd: project, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, HOME: work, TMPDIR: work, NODE_ENV: 'development', NEXT_TELEMETRY_DISABLED: '1', NEXT_DISABLE_VERSION_CHECK: '1', PIPELINE_SQLITE_PATH: dbPath, NODE_OPTIONS: `--require=${join(work, 'network-guard.cjs')}` },
  });
  child.stdout.on('data', (data) => { logs += data; });
  child.stderr.on('data', (data) => { logs += data; });
  child.on('error', (error) => { logs += `\n${error}`; });
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (interrupted) throw new Error('Test interrompu');
    if (child.exitCode !== null || child.signalCode !== null) throw new Error(`Serveur arrêté au démarrage :\n${logs}`);
    // Wait for this child to report readiness, not just for any service on the port.
    if (logs.includes('Ready in')) return base;
    await sleep(200);
  }
  throw new Error(`Délai de démarrage dépassé :\n${logs}`);
}

async function request(base, method = 'GET', body) {
  const response = await fetch(`${base}/api/contacts`, {
    method, headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000),
  });
  return { status: response.status, body: await response.json() };
}

try {
  // Refuse les connexions réseau sortantes hors boucle locale dans les processus Node du serveur.
  await writeFile(join(work, 'network-guard.cjs'), `const net = require('node:net');\nconst original = net.Socket.prototype.connect;\nnet.Socket.prototype.connect = function(...args) {\n  const a = args[0]; const opts = typeof a === 'object' && a !== null ? a : (typeof a === 'number' ? { port: a, host: typeof args[1] === 'string' ? args[1] : 'localhost' } : { path: a });\n  if (!opts.path && !['127.0.0.1', '::1', 'localhost'].includes(opts.host || 'localhost')) throw new Error('Connexion externe interdite par le test');\n  return original.apply(this, args);\n};\n`);
  for (const entry of ['app', 'components', 'data', 'lib', 'services', 'public', 'package.json', 'tsconfig.json', 'next.config.ts', 'next-env.d.ts']) {
    await cp(join(root, entry), join(project, entry), { recursive: true });
  }
  await symlink(join(root, 'node_modules'), join(project, 'node_modules'), 'dir');
  const database = join(work, 'contacts.sqlite');
  let base = await start(database);
  let result = await request(base);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, []);
  result = await request(base, 'POST', { nom: '   ' });
  assert.equal(result.status, 400);
  assert.ok(result.body.erreur);
  result = await request(base, 'POST', { nom: '  Contact fictif Épreuve  ' });
  assert.equal(result.status, 201);
  assert.equal(result.body.nom, 'Contact fictif Épreuve');
  assert.ok(result.body.id);
  const contact = result.body;
  result = await request(base);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, [contact]);
  await stop();
  base = await start(database);
  result = await request(base);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, [contact]);
  await stop();
  // Une base pointant vers un répertoire provoque une vraie erreur SQLite.
  base = await start(work);
  result = await request(base, 'POST', { nom: 'Autre contact fictif' });
  assert.equal(result.status, 500);
  assert.ok(result.body.erreur);
  console.log('OK : liste vide, validation 400, création 201, persistance après redémarrage, erreur SQLite 500.');
} catch (error) {
  console.error('Journaux du serveur :\n' + logs);
  throw error;
} finally {
  await stop();
  await rm(work, { recursive: true, force: true });
}
