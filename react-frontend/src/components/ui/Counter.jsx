export default function Counter({ label, value, note, icon, tone = '' }) {
  return <article className="stat">{icon && <span className={`stat-icon ${tone}`} aria-hidden="true">{icon}</span>}
    <div className="stat-top">{label}</div><div className="stat-value"><strong>{typeof value === 'number' ? value.toLocaleString() : value ?? '—'}</strong>{note && <small>{note}</small>}</div>
  </article>;
}
