import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getDriver } from '../api/drivers';
import { errorMessage } from '../api/client';
import DriverForm from '../components/DriverForm';

export default function EditDriver() {
  const { id } = useParams();
  const [driver, setDriver] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getDriver(id)
      .then(r => active && setDriver(r.data.data))
      .catch(e => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <>
      <Link className="back-link" to={`/drivers/${id}`}>
        ← Back to Driver Profile
      </Link>
      <div className="page-heading">
        <div>
          <h1>Update Driver Information</h1>
          <p className="muted">
            Maintain accurate, up-to-date driver records in the municipal registry.
          </p>
        </div>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : !driver || String(driver.id) !== id ? (
        <p role="status">Loading driver profile…</p>
      ) : driver.deleted_at ? (
        <p className="error">Inactive or suspended driver records cannot be edited.</p>
      ) : (
        <DriverForm key={driver.id} driver={driver} />
      )}
    </>
  );
}
