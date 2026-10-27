import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDriver } from '../api/drivers';
import { errorMessage } from '../api/client';
import DriverForm from '../components/DriverForm';
export default function EditDriver() {
  const { id } = useParams(); const [driver, setDriver] = useState(null), [error, setError] = useState('');
  useEffect(() => { let active = true; getDriver(id).then(r => active && setDriver(r.data.data)).catch(e => active && setError(errorMessage(e))); return () => { active = false; }; }, [id]);
  return <><Link className="back-link" to={`/drivers/${id}`}>← Driver details</Link><div className="page-heading"><div><h1>Edit driver</h1><p className="muted">Keep the registry accurate and up to date.</p></div></div>{error ? <p className="error" role="alert">{error}</p> : (!driver || String(driver.id) !== id) ? <p role="status">Loading driver…</p> : driver.deleted_at ? <p className="error">Inactive records cannot be edited.</p> : <DriverForm key={driver.id} driver={driver} />}</>;
}
