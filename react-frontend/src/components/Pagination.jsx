export default function Pagination({ data, onPage }) {
  if (!data || data.last_page <= 1) return null;
  return <div className="pagination"><span>Page {data.current_page} of {data.last_page} · {data.total} records</span><div><button className="button secondary" disabled={data.current_page <= 1} onClick={() => onPage(data.current_page - 1)}>Previous</button> <button className="button secondary" disabled={data.current_page >= data.last_page} onClick={() => onPage(data.current_page + 1)}>Next</button></div></div>;
}
