/** Pure presentation of background ZIP extraction and document scan progress. */
export const ACTIVE = ["queued", "running"];

const FAILURES = {
  access_denied: "Extraction stopped: you no longer have access to this opportunity.",
  source_unavailable: "Extraction failed: the uploaded ZIP could not be read. Upload it again.",
  invalid_archive: "Extraction failed: the file is not a valid ZIP archive.",
  zip_extraction_failed: "Extraction failed. Contact your administrator.",
};

const percent = (done, total) =>
  total > 0 ? Math.min(100, Math.round((100 * done) / total)) : 0;

/** Live progress of ZIP extraction and document scanning for one opportunity. */
export function importProgress(row) {
  const done = (row.processed || 0) + (row.skipped || 0) + (row.failed || 0);
  const total = row.entries_total || 0;
  if (row.status === "queued")
    return { label: "Waiting to start…", value: 0, indeterminate: true };
  if (row.status === "running")
    return total
      ? {
          label: `Extracting ${done} of ${total} files`,
          value: percent(done, total),
        }
      : { label: "Opening the archive…", value: 0, indeterminate: true };
  const skipped = row.skipped ? `, ${row.skipped} skipped` : "";
  const failed = row.failed ? `, ${row.failed} failed` : "";
  const extracted = `Extracted ${row.processed} files${skipped}${failed}`;
  return {
    label:
      row.status === "failed"
        ? `${FAILURES[row.error_code] || FAILURES.zip_extraction_failed}${row.processed ? ` ${extracted}.` : ""}`
        : extracted,
    value: 100,
    finished: true,
    failed: row.status === "failed",
  };
}

const number = (value) => new Intl.NumberFormat("en-GB").format(value);

/** "45 min", "1 h 30 min", "less than a minute". */
export function formatDuration(ms) {
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return "less than a minute";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}

const RATE_WINDOW_MS = 30000; // observe this long before estimating

/** Current scan stage: files are read first, then their text chunks are analysed. */
export function scanStage(analysis) {
  if (!analysis || analysis.stale || !ACTIVE.includes(analysis.status)) return null;
  const counts = analysis.counts || {};
  const progress = analysis.progress || {};
  const filesTotal = progress.files_total ?? counts.total ?? 0;
  const filesDone = progress.files_done ?? Math.max(0, filesTotal - (counts.queued || 0));
  if (!filesTotal || filesDone < filesTotal)
    return { key: "files", done: filesDone, total: filesTotal, noun: "Reading files" };
  const chunksTotal = progress.chunks_total || 0;
  const chunksDone = progress.chunks_done || 0;
  if (chunksTotal && chunksDone < chunksTotal)
    return { key: "chunks", done: chunksDone, total: chunksTotal, noun: "Analysing text" };
  return { key: "finishing", done: 0, total: 0, noun: "Finishing the scan…" };
}

/**
 * Scan progress with time left. `baseline` is the first observation of this stage
 * ({ key, done, at }); the estimate uses the rate since then.
 */
export function scanProgress(analysis, now = Date.now(), baseline = null) {
  const stage = scanStage(analysis);
  if (!stage) return null;
  if (!stage.total)
    return { label: stage.key === "files" ? "Preparing the document scan…" : stage.noun, value: 0, indeterminate: true };
  let eta = "Estimating time left…";
  if (baseline && baseline.key === stage.key && now - baseline.at >= RATE_WINDOW_MS) {
    const rate = (stage.done - baseline.done) / (now - baseline.at); // per ms
    eta = rate > 0 ? `about ${formatDuration((stage.total - stage.done) / rate)} left` : "Waiting for the worker…";
  }
  const step = stage.key === "chunks" ? "Step 2 of 2" : "Step 1 of 2";
  return {
    label: `${step} · ${stage.noun} ${number(stage.done)} of ${number(stage.total)} · ${eta}`,
    value: percent(stage.done, stage.total),
    stage: stage.key,
    done: stage.done,
  };
}
