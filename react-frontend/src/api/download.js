export function downloadFile(name, content, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportCsv(name, columns, rows) {
  const escape = value => { let text = String(value ?? ''); if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"`; };
  downloadFile(name, '\uFEFF' + [columns.map(c => c.label), ...rows.map(row => columns.map(c => row[c.key]))].map(row => row.map(escape).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
}
