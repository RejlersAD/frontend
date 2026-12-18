import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";

/*
 * Table editing for the review canvas Edit panel: auto-growing text fields, resizable columns
 * and row actions. Column widths are editor display only; they never reach the saved blocks,
 * so the generated proposal keeps the template's own table formatting.
 */

const MIN_COLUMN = 64;
const MAX_COLUMN = 960;
const MAX_ROWS = 300;

/** A textarea that grows with its content (and re-fits when its width changes) instead of clipping. */
export function AutoTextarea({ minRows = 1, maxHeight = 0, className = "", ...props }) {
  const ref = useRef(null);
  const fit = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = "auto";
    const borders = element.offsetHeight - element.clientHeight;
    const needed = element.scrollHeight + borders;
    const capped = maxHeight > 0 && needed > maxHeight;
    element.style.height = `${capped ? maxHeight : needed}px`;
    element.style.overflowY = capped ? "auto" : "hidden";
  }, [maxHeight]);

  useLayoutEffect(fit, [fit, props.value]);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return; // only width changes re-wrap the text
      width = element.clientWidth;
      fit();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [fit]);

  return <textarea ref={ref} rows={minRows} className={`spe-auto ${className}`.trim()} {...props} />;
}

AutoTextarea.propTypes = {
  minRows: PropTypes.number,
  maxHeight: PropTypes.number,
  className: PropTypes.string,
  value: PropTypes.string,
};

/** Starting column widths from the longest text in each column (wider for the expanded editor). */
function initialWidths(row, expanded) {
  const base = expanded ? 140 : 96;
  const most = expanded ? 420 : 220;
  return row.columns.map((column, c) => {
    const longest = Math.max(
      String(column || "").length,
      ...row.rows.map((cells) => String(cells[c] || "").length),
    );
    return Math.round(Math.min(most, Math.max(base, longest * (expanded ? 5.5 : 4))));
  });
}

/** Content widths scaled down to the space available, so default columns need no sideways scrolling. */
function fitToSpace(widths, available) {
  const total = widths.reduce((sum, value) => sum + value, 0);
  if (!available || total <= available) return widths;
  return widths.map((value) => Math.max(MIN_COLUMN, Math.floor((value * available) / total)));
}

const clampWidth = (value) => Math.min(MAX_COLUMN, Math.max(MIN_COLUMN, Math.round(value)));

function ColumnResizer({ index, width, onResize }) {
  const start = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const origin = event.clientX;
    handle.setPointerCapture?.(event.pointerId);
    handle.classList.add("is-dragging");
    const move = (moveEvent) => onResize(clampWidth(width + moveEvent.clientX - origin));
    const stop = () => {
      handle.classList.remove("is-dragging");
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  };
  const keys = (event) => {
    const step = event.shiftKey ? 64 : 16;
    if (event.key === "ArrowLeft") onResize(clampWidth(width - step));
    else if (event.key === "ArrowRight") onResize(clampWidth(width + step));
    else return;
    event.preventDefault();
  };
  return (
    <span
      className="spe-col-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize column ${index + 1}`}
      aria-valuenow={width}
      aria-valuemin={MIN_COLUMN}
      aria-valuemax={MAX_COLUMN}
      tabIndex={0}
      onPointerDown={start}
      onKeyDown={keys}
    />
  );
}

ColumnResizer.propTypes = {
  index: PropTypes.number.isRequired,
  width: PropTypes.number.isRequired,
  onResize: PropTypes.func.isRequired,
};

/**
 * The table grid of one table block: header cells, auto-growing body cells, resizable columns,
 * and per-row move / insert / delete. Edits go through `onChange` with the same row structure
 * (`columns`, `rows`) the section editor already saves.
 */
export function TableGrid({ row, label, disabled, expanded = false, onChange }) {
  const actions = expanded ? 132 : 88;
  const wrapRef = useRef(null);
  // Until a column is resized by hand, widths follow the content and the space available.
  const [custom, setCustom] = useState(null);
  const [space, setSpace] = useState(0);
  useLayoutEffect(() => {
    const element = wrapRef.current;
    if (!element) return undefined;
    const measure = () => setSpace(Math.max(0, element.clientWidth - actions - 2));
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [actions]);
  // Content widths are taken once, so columns do not shift while typing.
  const [natural] = useState(() => initialWidths(row, expanded));
  const base = natural.length === row.columns.length ? natural : initialWidths(row, expanded);
  const shown = custom && custom.length === row.columns.length ? custom : fitToSpace(base, space);
  const setWidths = setCustom;
  const blank = () => row.columns.map(() => "");
  const setRows = (rows) => onChange({ ...row, rows });
  const setCell = (r, c, value) =>
    setRows(
      row.rows.map((values, i) =>
        i === r ? row.columns.map((__, k) => (k === c ? value : values[k] || "")) : values,
      ),
    );
  const moveTo = (r, offset) => {
    const target = r + offset;
    if (target < 0 || target >= row.rows.length) return;
    const next = [...row.rows];
    [next[r], next[target]] = [next[target], next[r]];
    setRows(next);
  };
  const insertBelow = (r) => setRows([...row.rows.slice(0, r + 1), blank(), ...row.rows.slice(r + 1)]);
  const full = row.rows.length >= MAX_ROWS;
  const total = shown.reduce((sum, value) => sum + value, 0);

  return (
    <>
      <div ref={wrapRef} className={`spe-table-wrap${expanded ? " spe-table-wrap-expanded" : ""}`}>
        <table className="spe-table" style={{ width: `max(100%, ${total + actions}px)` }}>
          <colgroup>
            {shown.map((width, c) => (
              <col key={c} style={{ width: `${width}px` }} />
            ))}
            <col className="spe-col-actions" style={{ width: `${actions}px` }} />
          </colgroup>
          <thead>
            <tr>
              {row.columns.map((column, c) => (
                <th key={c}>
                  <AutoTextarea
                    aria-label={`${label} column ${c + 1} name`}
                    value={column}
                    maxLength={120}
                    disabled={disabled}
                    onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
                    onChange={(event) =>
                      onChange({
                        ...row,
                        columns: row.columns.map((value, i) => (i === c ? event.target.value : value)),
                      })
                    }
                  />
                  <ColumnResizer
                    index={c}
                    width={shown[c]}
                    onResize={(value) => setWidths(shown.map((item, i) => (i === c ? value : item)))}
                  />
                </th>
              ))}
              <th aria-label="Row actions" />
            </tr>
          </thead>
          <tbody>
            {row.rows.map((cells, r) => (
              <tr key={r}>
                {row.columns.map((_, c) => (
                  <td key={c}>
                    <AutoTextarea
                      aria-label={`${label} row ${r + 1} column ${c + 1}`}
                      value={cells[c] || ""}
                      maxLength={600}
                      disabled={disabled}
                      onChange={(event) => setCell(r, c, event.target.value)}
                    />
                  </td>
                ))}
                <td className="spe-row-tools">
                  <button type="button" aria-label={`Move ${label} row ${r + 1} up`} disabled={disabled || r === 0} onClick={() => moveTo(r, -1)}>
                    <ArrowUp size={13} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={`Move ${label} row ${r + 1} down`} disabled={disabled || r === row.rows.length - 1} onClick={() => moveTo(r, 1)}>
                    <ArrowDown size={13} aria-hidden="true" />
                  </button>
                  {expanded && (
                    <button type="button" aria-label={`Insert a row below ${label} row ${r + 1}`} disabled={disabled || full} onClick={() => insertBelow(r)}>
                      <Plus size={13} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${label} row ${r + 1}`}
                    disabled={disabled || row.rows.length === 1}
                    onClick={() => setRows(row.rows.filter((__, i) => i !== r))}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="spe-link" disabled={disabled || full} onClick={() => setRows([...row.rows, blank()])}>
        <Plus size={13} aria-hidden="true" />
        Add row
      </button>
    </>
  );
}

TableGrid.propTypes = {
  row: PropTypes.shape({
    columns: PropTypes.arrayOf(PropTypes.string).isRequired,
    rows: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.string)).isRequired,
  }).isRequired,
  label: PropTypes.string.isRequired,
  disabled: PropTypes.bool,
  expanded: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
};

/**
 * "Expand table": the same table in a spacious dialog. It edits the editor's own state, so
 * nothing is saved or lost by opening or closing it; Save & update PDF stays in the panel.
 */
export function TableDialog({ row, label, sectionTitle, disabled, onChange, onClose }) {
  const dialogRef = useRef(null);
  const overlayRef = useRef(null);
  // Cover the proposal page area (beside the application sidebar) rather than the whole window.
  const [frame, setFrame] = useState(null);
  useLayoutEffect(() => {
    const host = overlayRef.current?.parentElement?.closest(".spr-page");
    if (!host) return undefined;
    const measure = () => {
      const rect = host.getBoundingClientRect();
      setFrame({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(host);
    return () => { window.removeEventListener("resize", measure); observer?.disconnect(); };
  }, []);
  useEffect(() => {
    const opener = document.activeElement;
    dialogRef.current?.querySelector("textarea:not([disabled]), button:not([disabled])")?.focus();
    return () => opener?.focus?.();
  }, []);
  const titleId = `spe-table-dialog-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div
      ref={overlayRef}
      className="spr-dialog-overlay spe-table-overlay"
      style={frame ? { inset: "auto", top: `${frame.top}px`, left: `${frame.left}px`, width: `${frame.width}px`, height: `${frame.height}px` } : undefined}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="spr-dialog spe-table-dialog"
        onKeyDown={(event) => {
          if (event.key === "Escape") { event.stopPropagation(); onClose(); return; }
          if (event.key !== "Tab") return;
          const controls = [...event.currentTarget.querySelectorAll("button:not([disabled]), textarea:not([disabled]), [tabindex='0']")];
          const first = controls[0];
          const last = controls.at(-1);
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }}
      >
        <header className="spr-dialog-header">
          <div>
            <h2 id={titleId}>{label}</h2>
            {sectionTitle && <p className="spe-muted">{sectionTitle}</p>}
          </div>
          <button type="button" className="spr-icon-button" aria-label="Close the expanded table" onClick={onClose}>
            <X />
          </button>
        </header>
        <div className="spe-table-dialog-body">
          <AutoTextarea
            aria-label={`${label} introduction`}
            placeholder="Introduction (optional)"
            value={row.text}
            maxLength={4000}
            disabled={disabled}
            onChange={(event) => onChange({ ...row, text: event.target.value })}
          />
          <TableGrid row={row} label={label} disabled={disabled} expanded onChange={onChange} />
        </div>
        <footer className="spe-table-dialog-footer">
          <p className="spe-muted">Changes stay in the editor. Use Save &amp; update PDF in the panel to save them.</p>
          <button type="button" className="spr-button spr-button-primary" onClick={onClose}>Done</button>
        </footer>
      </section>
    </div>
  );
}

TableDialog.propTypes = {
  row: PropTypes.object.isRequired,
  label: PropTypes.string.isRequired,
  sectionTitle: PropTypes.string,
  disabled: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
