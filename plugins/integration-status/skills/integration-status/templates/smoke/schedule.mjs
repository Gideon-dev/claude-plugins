/**
 * `pnpm status:schedule`: an opt-in nightly smoke run on this machine.
 *
 *   (no flag)        register the task (default 02:00; `--at 23:30` to change)
 *   --status         say whether it is registered
 *   --remove         delete it
 *
 * Nothing registers this for you: a developer who never runs the command
 * gets no unattended runs. The run writes only gitignored files
 * (smoke/.last-run.json and .last-run.log); it never records, commits or
 * pushes. What it found shows on the local /integration-status page, in
 * `pnpm status:doc`, as a lint warning, and at the start of a Claude session.
 *
 * Windows only for now (Task Scheduler). The three functions below are the
 * whole interface, so launchd or cron can be added without touching callers.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const taskName = `IntegrationStatusSmoke-${basename(repoRoot).replaceAll(/[^\w.-]/g, '_')}`;
const STALE_HOURS = 20;

function schtasks(args) {
  return execFileSync('schtasks', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function xml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const windows = {
  status() {
    try {
      schtasks(['/Query', '/TN', taskName]);
      return true;
    } catch {
      return false;
    }
  },

  register(at) {
    // Node by absolute path, so the task does not depend on PATH or pnpm.
    const run = `"${process.execPath}" --disable-warning=ExperimentalWarning "${join(here, 'run.mjs')}" --if-stale ${STALE_HOURS}h --log`;
    const definition = `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Nightly integration-status smoke run for ${xml(repoRoot)}. Writes only smoke/.last-run.json and .last-run.log. Remove with: pnpm status:schedule --remove</Description>
  </RegistrationInfo>
  <Triggers>
    <CalendarTrigger>
      <StartBoundary>2025-01-01T${at}:00</StartBoundary>
      <Enabled>true</Enabled>
      <ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay>
    </CalendarTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>true</RunOnlyIfNetworkAvailable>
    <ExecutionTimeLimit>PT1H</ExecutionTimeLimit>
    <Enabled>true</Enabled>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>cmd.exe</Command>
      <Arguments>${xml(`/d /c "${run}"`)}</Arguments>
      <WorkingDirectory>${xml(repoRoot)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`;
    const folder = mkdtempSync(join(tmpdir(), 'integration-status-'));
    const file = join(folder, 'task.xml');
    try {
      // Task Scheduler reads UTF-16 with a byte-order mark.
      writeFileSync(file, `﻿${definition}`, 'utf16le');
      schtasks(['/Create', '/TN', taskName, '/XML', file, '/F']);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  },

  remove() {
    schtasks(['/Delete', '/TN', taskName, '/F']);
  },
};

const scheduler = process.platform === 'win32' ? windows : null;

if (!scheduler) {
  console.error(
    `Scheduling is not supported on ${process.platform} yet (Windows only for now).\n` +
      `Everything else works here: \`pnpm status:smoke\`, \`--record\`, and the notices.\n` +
      `To run it nightly yourself, schedule: node packages/integration-status/smoke/run.mjs --if-stale ${STALE_HOURS}h --log`,
  );
  process.exit(1);
}

const args = process.argv.slice(2);
try {
  if (args.includes('--status')) {
    console.log(
      scheduler.status()
        ? `Registered: "${taskName}" runs the smoke suite nightly on this machine.`
        : 'Not registered. `pnpm status:schedule` registers a nightly run on this machine.',
    );
  } else if (args.includes('--remove')) {
    if (scheduler.status()) {
      scheduler.remove();
      console.log(`Removed "${taskName}".`);
    } else {
      console.log('Nothing to remove: no nightly run is registered.');
    }
  } else {
    const index = args.indexOf('--at');
    const at = index === -1 ? '02:00' : args[index + 1];
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(at ?? '')) {
      console.error('--at needs a 24-hour time, for example --at 02:00');
      process.exit(2);
    }
    scheduler.register(at);
    console.log(
      `Registered "${taskName}": nightly at ${at}, or at the next sign-in if the machine was off.\n` +
        `It skips when a run happened in the last ${STALE_HOURS} h, and writes only smoke/.last-run.json and .last-run.log.\n` +
        'Remove it with `pnpm status:schedule --remove`.',
    );
  }
} catch (error) {
  console.error(
    `Task Scheduler refused: ${error instanceof Error ? (error.stderr?.toString().trim() || error.message) : error}`,
  );
  process.exit(1);
}
