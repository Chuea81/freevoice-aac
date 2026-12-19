import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { platform, arch, release } from 'node:os';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export const steps = ['lint', 'build', 'test:upgrade', 'test:backup', 'test:speech',
  'test:vocabulary', 'test:touch', 'test:recovery', 'test:review'];

const checks = [
  ['Personal vocabulary', ['upgrade'], 'Compare two upgrades of a representative profile with permission.'],
  ['Intentional input', ['touch', 'recovery'], 'Observe holds, cancellation, switch activation and confirmation. Check for unintended speech.'],
  ['Backup and restore', ['backup', 'recovery'], 'Restore across devices. Verify photos and recordings offline, including a blocked safety download.'],
  ['Health symbols', ['vocabulary', 'touch'], 'Compare both picture sets at actual tile size with a consenting AAC user.'],
  ['Stable words', ['touch'], 'Check learned positions, reach and corrections with the communicator.'],
  ['Language', ['vocabulary', 'touch', 'recovery'], 'Have a fluent reviewer assess labels, search, predictions and spoken language.'],
  ['First message', ['touch', 'recovery'], 'Observe first use without a name or avatar, then reopen personalization.'],
  ['Access', ['touch'], 'Try landscape, zoom, switch input, VoiceOver and TalkBack on physical devices.'],
  ['Playback recovery', ['speech', 'recovery'], 'Listen for Stop at completion, retry, recorded speech and the selected voice.'],
  ['Repeatable review', ['review', 'recovery'], 'Verify the candidate, device log, deferred update during speech and outstanding blockers.'],
];

function git(...args) {
  try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}

function candidate() {
  const revision = git('rev-parse', 'HEAD');
  const changes = revision && git('status', '--porcelain', '--untracked-files=normal');
  return revision ? {
    revision, branch: git('branch', '--show-current') || process.env.GITHUB_REF_NAME || 'detached',
    source: changes === null ? 'unknown' : changes ? 'dirty' : 'clean',
  } : {
    revision: process.env.AAC_ARCHIVE_REVISION || 'unknown',
    branch: process.env.AAC_ARCHIVE_BRANCH || 'unknown',
    source: process.env.AAC_ARCHIVE_REVISION ? 'Git archive (provided revision)' : 'unverified source',
  };
}

export function stepResult(name, status, output) {
  if (status !== 0) return 'FAIL';
  if (!name.startsWith('test:')) return 'PASS';
  // An empty, skipped or partially executed suite is not evidence of a pass.
  const count = label => Number(output.match(new RegExp('(?:^|\\s)' + label + ' (\\d+)', 'm'))?.[1]);
  const total = count('tests');
  return total > 0 && count('pass') === total && count('fail') === 0 && count('skipped') === 0
    ? 'PASS (' + total + ')' : 'INCOMPLETE';
}

export function renderReview({ branch, revision, source, browser, bundle, started, results }) {
  const passing = name => results[name]?.startsWith('PASS');
  const running = steps.find(step => results[step] === 'Running');
  const failed = steps.find(step => results[step] && results[step] !== 'Running' && !passing(step));
  const pending = steps.find(step => !results[step]);
  const rows = checks.map(([item, suites, task], i) => {
    const labels = suites.map(s => 'test:' + s);
    const status = labels.includes(running) ? 'Running' :
      labels.some(s => results[s] && !passing(s)) ? 'Review failed suite' :
      labels.every(passing) ? 'Passed' : 'Pending';
    return '| ' + [i + 1, item, status + ' (' + suites.join(', ') + ')', 'Pending', task].join(' | ') + ' |';
  });
  return [
    '# FreeVoice AAC candidate review', '',
    '**RELEASE HOLD** · ' + (running ? 'Running ' + running : failed ? 'Check failed or incomplete · ' + failed :
      pending ? 'Automated checks incomplete' : 'Automated checks passed. Device and participant review pending.'),
    '', 'Never release with vocabulary loss or unintended speech. Record any such finding as a blocker. No automated run clears this hold.',
    '', '## Candidate', '',
    '- Branch · ' + branch, '- Revision · ' + revision, '- Source · ' + source,
    '- Started (UTC) · ' + started, '- Entry bundle · ' + bundle,
    '- Environment · ' + [platform(), release(), arch(), process.version, browser].join(' · '),
    '- Automated access · Disposable Chromium profiles, emulated touch, keyboard, pointer and programmatic activation. Speech requests are simulated.',
    '', '## Automated checks', '',
    ...steps.map(step => '- ' + step + ' · ' + (results[step] || 'Not run')),
    '', '## Ten review items', '',
    '| # | Item | Automated evidence | Observed result | Human check |',
    '| --- | --- | --- | --- | --- |', ...rows,
    '', '## Device and participant log', '',
    'Add one row per item and access method. Use only anonymous results. Exclude messages, contact details, photos and audio.',
    '', '| Item | Device and OS | Browser | Access method | Outcome | Blocker or next check |',
    '| --- | --- | --- | --- | --- | --- |',
    '| All | Pending | Pending | Pending | Pending | Physical and participant checks outstanding |', '',
  ].join('\n');
}

async function run() {
  const started = new Date().toISOString();
  const record = { ...candidate(), started, browser: 'Chromium pending', bundle: 'Not built', results: {} };
  const file = 'review-results/aac-' + started.replace(/[:.]/g, '-') + '.md';
  mkdirSync('review-results', { recursive: true });
  console.log('AAC review record', file);
  const save = () => writeFileSync(file, renderReview(record));
  save();
  for (const step of steps) {
    record.results[step] = 'Running';
    console.log('Running', step);
    save();
    try {
      if (step === 'test:touch') {
        const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
        record.browser = 'Chromium ' + browser.version();
        await browser.close();
      }
      const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', step], {
        encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      });
      process.stdout.write(result.stdout || '');
      process.stderr.write(result.stderr || '');
      if (result.error) throw result.error;
      const state = stepResult(step, result.status, result.stdout || '');
      if (step === 'build' && state === 'PASS') {
        const names = readdirSync('dist/app/assets').filter(name => /^index-.*\.js$/.test(name));
        if (names.length !== 1) throw new Error('Expected one app entry bundle');
        const digest = createHash('sha256').update(readFileSync('dist/app/assets/' + names[0])).digest('hex');
        record.bundle = names[0] + ' · SHA-256 ' + digest;
      }
      record.results[step] = state;
      if (!state.startsWith('PASS')) {
        process.exitCode = 1;
        return;
      }
    } finally {
      if (record.results[step] === 'Running') record.results[step] = 'INCOMPLETE';
      save();
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run();
