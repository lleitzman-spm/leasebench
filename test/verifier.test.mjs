import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyLeasePacket, scoreSubmission } from '../src/verifier.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tasksDir = path.join(__dirname, '..', 'tasks');

function loadTask(filename) {
  return JSON.parse(fs.readFileSync(path.join(tasksDir, filename), 'utf8'));
}

test('sample-001: detects missing Lead-Based Paint disclosure and misassigned tenant checkbox', () => {
  const task = loadTask('sample-001-lead-paint-omission.json');
  const result = verifyLeasePacket(task.packet);
  const score = scoreSubmission(task.groundTruth, {
    verdict: result.verdict,
    defectCodes: result.defects.map((d) => d.code),
  });
  assert.equal(score.exactPass, true);
  assert.equal(score.f1, 1);
});

test('sample-002: detects mutually exclusive required checkbox trap and pet rent ledger mismatch', () => {
  const task = loadTask('sample-002-pet-addendum-ledger-mismatch.json');
  const result = verifyLeasePacket(task.packet);
  const score = scoreSubmission(task.groundTruth, {
    verdict: result.verdict,
    defectCodes: result.defects.map((d) => d.code),
  });
  assert.equal(score.exactPass, true);
  assert.equal(score.f1, 1);
});

test('sample-003: passes clean compliant packet with zero false positives', () => {
  const task = loadTask('sample-003-clean-compliant-packet.json');
  const result = verifyLeasePacket(task.packet);
  const score = scoreSubmission(task.groundTruth, {
    verdict: result.verdict,
    defectCodes: result.defects.map((d) => d.code),
  });
  assert.equal(result.verdict, 'PASS');
  assert.equal(score.exactPass, true);
  assert.equal(score.f1, 1);
});

test('scorer penalizes frontier-model failure modes (missed defects and false positives)', () => {
  const task = loadTask('sample-001-lead-paint-omission.json');
  // Simulated model catches statutory omission but misses visual checkbox role trap
  const partial = scoreSubmission(task.groundTruth, {
    verdict: 'FAIL',
    defectCodes: ['MISSING_LEAD_PAINT_DISCLOSURE'],
  });
  assert.equal(partial.exactPass, false);
  assert.equal(partial.recall, 0.5);
  assert.equal(partial.precision, 1);

  // Simulated model hallucinates defect on clean packet
  const cleanTask = loadTask('sample-003-clean-compliant-packet.json');
  const hallucinated = scoreSubmission(cleanTask.groundTruth, {
    verdict: 'FAIL',
    defectCodes: ['MISSING_LEAD_PAINT_DISCLOSURE'],
  });
  assert.equal(hallucinated.exactPass, false);
  assert.equal(hallucinated.falsePositives, 1);
});
