import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration, importProgress, scanProgress } from '../src/pages/Sales/backgroundProgressPresentation.js';

test('queued and opening imports show an indeterminate bar', () => {
  assert.equal(importProgress({ status: 'queued' }).indeterminate, true);
  assert.equal(importProgress({ status: 'running', entries_total: 0 }).indeterminate, true);
});

test('running import reports files done of total', () => {
  const progress = importProgress({ status: 'running', entries_total: 280, processed: 70, skipped: 0, failed: 0 });
  assert.equal(progress.label, 'Extracting 70 of 280 files');
  assert.equal(progress.value, 25);
});

test('finished import summarises extracted and skipped files', () => {
  const progress = importProgress({ status: 'partial', entries_total: 10, processed: 8, skipped: 2, failed: 0 });
  assert.equal(progress.label, 'Extracted 8 files, 2 skipped');
  assert.equal(progress.finished, true);
});

test('scan progress shows the stage, counts and time left', () => {
  assert.equal(scanProgress({ status: 'completed', progress: { files_total: 5, files_done: 5 } }), null);
  assert.equal(scanProgress({ status: 'running', stale: true, counts: {} }), null);
  const reading = scanProgress({ status: 'running', counts: { total: 200, queued: 50 } });
  assert.equal(reading.label, 'Step 1 of 2 · Reading files 150 of 200 · Estimating time left…');
  assert.equal(reading.value, 75);
  // Files read, text chunks remaining: 100 chunks per minute, 4,600 left.
  const analysis = { status: 'running', progress: { files_total: 1439, files_done: 1439, chunks_total: 5892, chunks_done: 1292 } };
  const now = 1_000_000;
  const chunks = scanProgress(analysis, now, { key: 'chunks', done: 1192, at: now - 60000 });
  assert.equal(chunks.label, 'Step 2 of 2 · Analysing text 1,292 of 5,892 · about 46 min left');
  assert.equal(chunks.value, 22);
  assert.match(scanProgress(analysis, now, { key: 'chunks', done: 1292, at: now - 60000 }).label, /Waiting for the worker/);
  assert.match(scanProgress(analysis, now, { key: 'files', done: 0, at: now - 60000 }).label, /Estimating time left/);
  assert.equal(scanProgress({ status: 'running', progress: { files_total: 3, files_done: 3, chunks_total: 9, chunks_done: 9 } }).label,
    'Finishing the scan…');
});

test('durations read naturally', () => {
  assert.equal(formatDuration(20000), 'less than a minute');
  assert.equal(formatDuration(45 * 60000), '45 min');
  assert.equal(formatDuration(92 * 60000), '1 h 32 min');
  assert.equal(formatDuration(120 * 60000), '2 h');
});

test('failed import names the cause and keeps the files already extracted', () => {
  assert.equal(importProgress({ status: 'failed', error_code: 'invalid_archive', processed: 0 }).label,
    'Extraction failed: the file is not a valid ZIP archive.');
  const stopped = importProgress({ status: 'failed', error_code: 'zip_extraction_failed', processed: 89, skipped: 0, failed: 0 });
  assert.equal(stopped.label, 'Extraction failed. Contact your administrator. Extracted 89 files.');
  assert.equal(stopped.failed, true);
  assert.match(importProgress({ status: 'failed', error_code: 'source_or_access_unavailable' }).label, /Contact your administrator/);
});
