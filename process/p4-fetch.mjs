#!/usr/bin/env node
// Process4's fetch: a session's first command, `node process/p4-fetch.mjs`, run from the product's repository root (build
// text 1, section 2; the owner's "Decision on Item 19: A, as recommended", 4 Dec 2026). One standalone line, so one exact
// allow rule in the product's `.claude/settings.json` accepts it by rule and the Auto-mode classifier does not judge it.
// It reads the commit the process config names, makes the copy at $HOME/process4/<commit> (clone, checkout, `npm ci` in
// tool/) unless it is already there, and links the fixed folder /root/process4/current to it. Copied into the product from
// the process's shims/ at a version move, as the required-run workflow is; never edited in the product.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const LINK = process.env.P4_FETCH_LINK || '/root/process4/current'; // the variable only for the tool's own tests

function fail(why) {
  process.stderr.write(`p4-fetch: ${why}\n`);
  process.exit(1);
}

let cfg;
try { cfg = JSON.parse(readFileSync('process.json', 'utf8')); } catch { fail('run it from the product\'s repository root, where process.json is'); }
const { repository, commit } = cfg.process || {};
if (!repository || !/^[0-9a-f]{40}$/.test(commit || '')) fail('process.json must name process.repository and a 40-character process.commit');

const dir = join(homedir(), 'process4', commit);
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
const done = join(dir, '.p4-fetched'); // written last, so a fetch cut short is made again
if (!existsSync(done)) {
  if (!existsSync(join(dir, '.git'))) run('git', ['clone', '-q', repository, dir]);
  run('git', ['-C', dir, 'checkout', '-q', commit]);
  run('npm', ['ci', '-s'], join(dir, 'tool'));
  writeFileSync(done, `${commit}\n`);
}
// Replace the link in one step: a new link beside it, renamed over the old.
mkdirSync(dirname(LINK), { recursive: true });
const tmp = `${LINK}.${process.pid}`;
symlinkSync(dir, tmp);
renameSync(tmp, LINK);
process.stdout.write(`p4-fetch: the process at ${commit.slice(0, 10)} is in ${dir}, linked from ${LINK}\n`);
