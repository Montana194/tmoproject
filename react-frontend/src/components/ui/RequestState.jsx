export default function RequestState({ loading, error, retry }) {
  if (error) return <div className="error" role="alert">{error}{retry && <button className="button secondary" onClick={retry}>Try again</button>}</div>;
  return loading ? <div className="empty" role="status">Loading records…</div> : null;
}
