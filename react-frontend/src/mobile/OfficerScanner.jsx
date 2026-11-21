import { useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import client, { errorMessage } from '../api/client';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';

export default function OfficerScanner() {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  const [preview, setPreview] = useState('');
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [rawText, setRawText] = useState('');
  const [licenseInput, setLicenseInput] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  async function lookupDriver(ocrText, manualLicense = '') {
    setVerifying(true);
    setError('');
    try {
      const res = await client.post('/api/officer/scan-license', {
        raw_text: ocrText,
        license_number: manualLicense,
      });
      const data = res.data.data;
      setResult(data);
      if (data.detected_license && !manualLicense) {
        setLicenseInput(data.detected_license);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setVerifying(false);
    }
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setResult(null);
    setError('');
    setRawText('');
    setLicenseInput('');
    setScanning(true);
    setProgress(5);
    setStatusText('Initializing AI OCR engine…');

    let worker = null;
    try {
      worker = await createWorker('eng', 1, {
        logger: m => {
          if (m.status === 'recognizing text') {
            setStatusText('Reading license & plate characters…');
            setProgress(Math.max(15, Math.round((m.progress || 0) * 100)));
          } else if (m.status) {
            setStatusText('Loading OCR model…');
          }
        },
      });

      const { data: { text } } = await worker.recognize(file);
      const cleaned = (text || '').trim();
      setRawText(cleaned);
      setProgress(100);
      setStatusText('Matching with Bongabong TMO registry…');

      await lookupDriver(cleaned, '');
    } catch (e) {
      setError('Could not scan the image. Please retake in better lighting or type the license number below.');
    } finally {
      if (worker) {
        await worker.terminate().catch(() => {});
      }
      setScanning(false);
    }
  }

  function handleManualVerify(e) {
    e.preventDefault();
    if (!licenseInput.trim() && !rawText.trim()) {
      setError('Scan a license photo or enter a license number first.');
      return;
    }
    lookupDriver(rawText, licenseInput.trim());
  }

  function resetScan() {
    setPreview('');
    setRawText('');
    setLicenseInput('');
    setResult(null);
    setError('');
    setProgress(0);
    setStatusText('');
  }

  const matchedDriver = result?.driver;

  return (
    <>
      <Card className="mobile-driver">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <Badge tone="green">AI OCR · COMPUTER VISION</Badge>
          {preview && (
            <button
              type="button"
              onClick={resetScan}
              style={{ background: 'none', border: 'none', color: '#1B4FD8', fontWeight: 600, cursor: 'pointer', fontSize: '13px' }}
            >
              Reset
            </button>
          )}
        </div>
        <h2 style={{ margin: '0 0 6px 0' }}>Scan Driver’s License or Plate</h2>
        <p className="muted" style={{ margin: '0 0 16px 0', fontSize: '13px' }}>
          Take a clear photo of an LTO Driver’s License or plate number to automatically extract the ID and verify the driver’s violation history.
        </p>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />

        <div style={{ display: 'grid', gap: '10px' }}>
          <Button
            type="button"
            className="full"
            disabled={scanning}
            onClick={() => cameraInputRef.current?.click()}
          >
            {scanning ? 'Scanning with AI…' : '📷 Capture License / Plate Photo'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="full"
            disabled={scanning}
            onClick={() => galleryInputRef.current?.click()}
          >
            🖼️ Choose Photo from Gallery
          </Button>
        </div>

        {preview && (
          <div style={{ marginTop: '14px' }}>
            <img
              src={preview}
              alt="Scanned license preview"
              style={{
                width: '100%',
                maxHeight: '220px',
                objectFit: 'cover',
                borderRadius: '10px',
                border: '1px solid #d7e2ea',
              }}
            />
          </div>
        )}

        {scanning && (
          <div style={{ marginTop: '14px' }} role="status">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
              <span>{statusText}</span>
              <strong>{progress}%</strong>
            </div>
            <div style={{ width: '100%', height: '8px', background: '#e5edf4', borderRadius: '999px', overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: '#0e6fb7', transition: 'width 0.2s ease' }} />
            </div>
          </div>
        )}
      </Card>

      <Card className="mobile-driver">
        <form onSubmit={handleManualVerify}>
          <label htmlFor="ocr-license" style={{ display: 'block', fontWeight: 600, marginBottom: '6px' }}>
            Detected License / Plate Number
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              id="ocr-license"
              type="text"
              value={licenseInput}
              placeholder="e.g. D01-23-456789"
              onChange={e => setLicenseInput(e.target.value.toUpperCase())}
              style={{ flex: 1, minWidth: 0 }}
            />
            <Button type="submit" disabled={verifying || scanning}>
              {verifying ? 'Checking…' : 'Verify'}
            </Button>
          </div>
          {rawText && (
            <details style={{ marginTop: '10px', fontSize: '12px', color: '#5b6b79' }}>
              <summary style={{ cursor: 'pointer' }}>View raw OCR extracted text</summary>
              <pre style={{ whiteSpace: 'pre-wrap', background: '#f4f7fa', padding: '8px', borderRadius: '6px', marginTop: '6px' }}>
                {rawText}
              </pre>
            </details>
          )}
        </form>
      </Card>

      {error && <p className="error" role="alert">{error}</p>}

      {matchedDriver && (
        <Card className="mobile-driver">
          <div className="profile-identity">
            <span className="avatar">{matchedDriver.first_name[0]}{matchedDriver.last_name[0]}</span>
            <div>
              <h3>{matchedDriver.first_name} {matchedDriver.last_name}</h3>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <Badge tone={matchedDriver.deleted_at || matchedDriver.status === 'pending' ? 'amber' : 'green'}>
                  {matchedDriver.deleted_at ? 'Inactive' : matchedDriver.status === 'pending' ? 'Pending' : 'Verified Active'}
                </Badge>
                {result.repeat_offender && (
                  <Badge tone="amber">⚠ Repeat Offender ({matchedDriver.tickets_count} tickets)</Badge>
                )}
              </div>
            </div>
          </div>
          <p><strong>License:</strong> {matchedDriver.license_number}</p>
          <p><strong>Contact:</strong> {matchedDriver.phone}</p>
          <p><strong>Recorded Tickets:</strong> {matchedDriver.tickets_count}</p>
          <div style={{ display: 'grid', gap: '8px', marginTop: '12px' }}>
            {!matchedDriver.deleted_at && matchedDriver.status !== 'pending' && (
              <Button to={`/mobile/issue?driver=${matchedDriver.id}`} className="full">
                + Issue traffic ticket for this driver →
              </Button>
            )}
            <Button to={`/mobile/drivers/${matchedDriver.id}`} variant="secondary" className="full">
              View complete offense history →
            </Button>
          </div>
        </Card>
      )}

      {result && result.scan_status === 'multiple_matches' && result.matches?.length > 0 && (
        <>
          <h3>Possible Matches</h3>
          {result.matches.map(d => (
            <Card key={d.id} className="mobile-driver">
              <h3>{d.first_name} {d.last_name}</h3>
              <p>License: {d.license_number} · Tickets: {d.tickets_count}</p>
              <Button to={`/mobile/issue?driver=${d.id}`} className="full">
                Select & Issue Ticket →
              </Button>
            </Card>
          ))}
        </>
      )}

      {result && result.scan_status === 'not_found' && (
        <Card className="mobile-driver">
          <Badge tone="amber">Not Found in Registry</Badge>
          <p style={{ marginTop: '8px' }}>
            No registered driver matched <strong>{result.detected_license || licenseInput || 'the scanned image'}</strong>.
          </p>
          <p className="muted" style={{ fontSize: '13px' }}>
            Ask the driver to create an account on the TrafficGuard landing page, or search manually in the Drivers tab.
          </p>
          <Button to="/mobile/drivers" variant="secondary" className="full">
            Search Drivers Manually →
          </Button>
        </Card>
      )}
    </>
  );
}
