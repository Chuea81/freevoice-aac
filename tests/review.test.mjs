import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { steps, renderReview, stepResult } from '../scripts/review-aac.mjs';

const candidate = {
  branch: 'candidate', revision: 'abc123', source: 'dirty',
  browser: 'Chromium test', bundle: 'example.js', started: '2026-12-17',
};

test('review record has ten pending observations even after a complete automated run', () => {
  const results = Object.fromEntries(steps.map(s => [s, 'PASS']));
  const text = renderReview({ ...candidate, results });
  assert.equal(text.split('\n').filter(l => /^\| \d+ \|.*\| Pending \|/.test(l)).length, 10);
  assert.match(text, /RELEASE HOLD/);
  assert.match(text, /Source · dirty/);
  for (const field of Object.values(candidate)) assert.ok(text.includes(field));
  assert.match(text, /Device and OS .*Access method .*Blocker/);
});

test('failed or skipped suites never count as passing and logs stay out of the record', () => {
  const ongoing = renderReview({ ...candidate, results: { 'test:touch': 'Running' } });
  assert.match(ongoing, /RELEASE HOLD.*Running test:touch/);
  assert.match(ongoing, /Stable words .* Running/);
  assert.doesNotMatch(ongoing, /test:touch · Not run/);
  const log = 'PRIVATE-FIXTURE\n# tests 5\n# pass 5\n# fail 0\n# skipped 0';
  assert.equal(stepResult('test:touch', 0, log), 'PASS (5)');
  for (const incomplete of ['', log.replace('tests 5', 'tests 6'), log.replace('skipped 0', 'skipped 1')]) {
    assert.equal(stepResult('test:touch', 0, incomplete), 'INCOMPLETE');
  }
  for (const step of ['lint', 'test:vocabulary']) {
    const text = renderReview({ ...candidate, results: { [step]: stepResult(step, 1, log) } });
    assert.ok(text.includes('Check failed or incomplete · ' + step));
    assert.match(text, /RELEASE HOLD/);
    assert.doesNotMatch(text, /PRIVATE-FIXTURE|Automated checks passed/);
    assert.match(text, /test:recovery · Not run/);
  }
});

test('CI installs Chromium and runs the same fail-fast review once before any upload', () => {
  const workflow = readFileSync(new URL('../.github/workflows/build-deploy.yml', import.meta.url), 'utf8');
  assert.match(workflow, /node-version: '24'/);
  for (const job of ['build', 'deploy']) {
    const body = workflow.split('\n  ' + job + ':')[1].split(/\n  \w+:/)[0];
    assert.match(body, /timeout-minutes: [1-9]\d*/);
  }
  assert.ok(workflow.includes("github.ref == 'refs/heads/main' && github.event_name == 'push'"));
  const build = workflow.split('\n  deploy:')[0];
  const review = build.indexOf('run: npm run review:aac');
  assert.ok(build.indexOf('playwright install') > 0 && build.indexOf('playwright install') < review);
  assert.ok(build.indexOf('actions/upload-artifact') > review);
  assert.doesNotMatch(build, /continue-on-error|run: npm run build/);
  assert.equal(steps.filter(step => step === 'build').length, 1);
  assert.deepEqual(steps, ['lint', 'build', 'test:upgrade', 'test:backup', 'test:speech',
    'test:vocabulary', 'test:touch', 'test:recovery', 'test:review']);
});

test('the internal avatar preview is absent from both site roots and offline installation', () => {
  for (const dir of ['dist', 'dist/app']) {
    assert.equal(existsSync(new URL('../' + dir + '/avatar-preview.html', import.meta.url)), false);
  }
  const worker = readFileSync(new URL('../dist/app/sw.js', import.meta.url), 'utf8');
  assert.ok(!worker.includes('avatar-preview.html'));
});
