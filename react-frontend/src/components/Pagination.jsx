export default function Pagination({ data, onPage, perPage, onPerPage }) {
  if (!data) return null;
  const current = Number(data.current_page || 1);
  const last = Number(data.last_page || 1);
  const total = Number(data.total || 0);
  const per = Number(data.per_page || perPage || 15);
  const from = total === 0 ? 0 : (current - 1) * per + 1;
  const to = Math.min(total, current * per);

  if (last <= 1 && !onPerPage) return null;

  // Build compact page number window
  const pages = [];
  const start = Math.max(1, current - 2);
  const end = Math.min(last, current + 2);
  if (start > 1) {
    pages.push(1);
    if (start > 2) pages.push('...');
  }
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < last) {
    if (end < last - 1) pages.push('...');
    pages.push(last);
  }

  return (
    <div className="pagination">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <span>
          Showing <strong>{from}–{to}</strong> of <strong>{total}</strong> records (Page {current} of {last})
        </span>
        {onPerPage && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, fontSize: '12px', fontWeight: 500 }}>
            Rows:
            <select
              value={per}
              onChange={(e) => onPerPage(Number(e.target.value))}
              style={{ width: 'auto', padding: '5px 8px', fontSize: '12px', borderRadius: '8px' }}
              aria-label="Rows per page"
            >
              {[5, 10, 15, 25, 50].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {total > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button className="button secondary" disabled={current <= 1} onClick={() => onPage(current - 1)}>
            ← Previous
          </button>
          {pages.map((p, idx) =>
            p === '...' ? (
              <span key={`ellipsis-${idx}`} style={{ padding: '0 4px', color: 'var(--muted)' }}>…</span>
            ) : (
              <button
                key={p}
                className={`button ${p === current ? 'primary' : 'secondary'}`}
                style={{ minWidth: '38px', padding: '8px 12px' }}
                onClick={() => onPage(p)}
                disabled={p === current}
              >
                {p}
              </button>
            )
          )}
          <button className="button secondary" disabled={current >= last} onClick={() => onPage(current + 1)}>
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
