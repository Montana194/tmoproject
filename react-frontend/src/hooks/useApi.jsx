import { useEffect, useState } from 'react';
import client, { errorMessage } from '../api/client';

export default function useApi(path, params = {}) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [version, refresh] = useState(0);
  const query = JSON.stringify(params);
  useEffect(() => {
    const controller = new AbortController();
    setState(s => ({ ...s, loading: true, error: '' }));
    const timer = setTimeout(() => client.get(path, { params: JSON.parse(query), signal: controller.signal })
      .then(r => { if (!controller.signal.aborted) setState({ data: r.data, loading: false, error: '' }); })
      .catch(e => { if (!controller.signal.aborted) setState({ data: null, loading: false, error: errorMessage(e) }); }), 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [path, query, version]);
  return { ...state, retry: () => refresh(v => v + 1) };
}
