/** Change one row or column of a simple table, returning the new table. */
export function editTable(table, cell, action) {
  const row = cell.parentElement;
  if ([...table.querySelectorAll('td, th')].some(item => item.colSpan > 1 || item.rowSpan > 1)) return null;
  const rowIndex = [...table.rows].indexOf(row);
  const column = cell.cellIndex;
  const copy = table.cloneNode(true);
  const target = copy.rows[rowIndex];
  const blank = (source, tag = source.tagName) => {
    const created = document.createElement(tag);
    if (source.getAttribute('style')) created.setAttribute('style', source.getAttribute('style'));
    created.innerHTML = '<br>';
    return created;
  };
  if (action === 'add-row') {
    const added = document.createElement('tr');
    [...target.cells].forEach(source => added.append(blank(source, 'td')));
    // A row added below a <thead> heading belongs to the table body.
    const body = target.parentElement.tagName === 'THEAD' && copy.tBodies[0];
    if (body) body.prepend(added); else target.after(added);
  } else if (action === 'add-column') {
    [...copy.rows].forEach(item => { const source = item.cells[Math.min(column, item.cells.length - 1)]; source?.after(blank(source)); });
  } else if (action === 'delete-row') {
    target.remove();
  } else if (action === 'delete-column') {
    [...copy.rows].forEach(item => item.cells[column]?.remove());
  }
  return copy.querySelector('td, th') ? copy : 'empty';
}
