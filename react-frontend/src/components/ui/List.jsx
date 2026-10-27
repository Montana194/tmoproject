export default function List({ columns, items = [], empty = 'No records found.', rowKey = 'id', label = 'Records' }) {
  if (!items.length) return <div className="empty">{empty}</div>;
  return <div className="table-wrap"><table aria-label={label}><thead><tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}</tr></thead>
    <tbody>{items.map(item => <tr key={item[rowKey]}>{columns.map(c => <td key={c.key}>{c.render ? c.render(item) : item[c.key]}</td>)}</tr>)}</tbody>
  </table></div>;
}
