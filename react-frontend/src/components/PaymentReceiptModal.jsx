import Button from './ui/Button';

export default function PaymentReceiptModal({ ticket, onClose }) {
  if (!ticket) return null;

  const driverName = ticket.driver
    ? `${ticket.driver.first_name || ''} ${ticket.driver.last_name || ''}`.trim()
    : 'Registered Driver';
  const orNumber = `OR-${ticket.ticket_number || ticket.id}`;
  const paidAt = ticket.paid_at
    ? new Date(ticket.paid_at).toLocaleString('en-PH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Settled';
  const issuedAt = ticket.issued_at
    ? new Date(ticket.issued_at).toLocaleDateString('en-PH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '—';
  const amount = Number(ticket.fine_amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <div
      className="receipt-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .receipt-printable, .receipt-printable * {
            visibility: visible !important;
          }
          .receipt-printable {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            box-shadow: none !important;
            border: 1px solid #111827 !important;
            margin: 0 !important;
          }
          .receipt-no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        className="receipt-printable"
        style={{
          background: '#ffffff',
          color: '#0f172a',
          width: '100%',
          maxWidth: '480px',
          borderRadius: '14px',
          border: '2px solid #0f172a',
          boxShadow: '0 24px 48px rgba(15, 23, 42, 0.28)',
          padding: '24px',
          position: 'relative',
        }}
      >
        <div
          style={{
            textAlign: 'center',
            borderBottom: '2px dashed #cbd5e1',
            paddingBottom: '14px',
            marginBottom: '16px',
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.08em', color: '#475569' }}>
            REPUBLIC OF THE PHILIPPINES
          </div>
          <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
            MUNICIPALITY OF BONGABONG
          </div>
          <div style={{ fontSize: '0.8rem', color: '#475569' }}>
            Traffic Management Office &amp; Municipal Treasury
          </div>
          <h2
            id="receipt-title"
            style={{
              margin: '10px 0 4px',
              fontSize: '1.1rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: '#065f46',
            }}
          >
            OFFICIAL PAYMENT RECEIPT (RESIBO)
          </h2>
          <div
            style={{
              display: 'inline-block',
              marginTop: '4px',
              padding: '3px 12px',
              borderRadius: '999px',
              background: '#d1fae5',
              color: '#065f46',
              border: '1px solid #059669',
              fontWeight: 800,
              fontSize: '0.78rem',
              letterSpacing: '0.08em',
            }}
          >
            ✓ PAID / SETTLED
          </div>
        </div>

        <div style={{ display: 'grid', gap: '10px', fontSize: '0.88rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#64748b' }}>Receipt No.:</span>
            <strong className="mono">{orNumber}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#64748b' }}>Citation Ticket #:</span>
            <strong className="mono">{ticket.ticket_number}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#64748b' }}>Driver Name:</span>
            <strong style={{ textAlign: 'right' }}>{driverName}</strong>
          </div>
          {ticket.driver?.license_number && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ color: '#64748b' }}>License #:</span>
              <strong className="mono">{ticket.driver.license_number}</strong>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#64748b', flexShrink: 0 }}>Violation(s):</span>
            <strong style={{ textAlign: 'right' }}>{ticket.violation}</strong>
          </div>
          {ticket.location && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ color: '#64748b' }}>Location:</span>
              <span style={{ textAlign: 'right' }}>{ticket.location}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span style={{ color: '#64748b' }}>Issued Date:</span>
            <span>{issuedAt}</span>
          </div>
          {ticket.officer?.name && (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ color: '#64748b' }}>Issued By:</span>
              <span>{ticket.officer.name}</span>
            </div>
          )}
        </div>

        <div
          style={{
            margin: '16px 0',
            padding: '14px',
            borderRadius: '10px',
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontWeight: 700, color: '#166534', fontSize: '0.92rem' }}>
            TOTAL AMOUNT PAID
          </span>
          <span style={{ fontWeight: 800, color: '#065f46', fontSize: '1.35rem' }}>
            ₱{amount}
          </span>
        </div>

        <div
          style={{
            borderTop: '2px dashed #cbd5e1',
            paddingTop: '12px',
            display: 'grid',
            gap: '6px',
            fontSize: '0.82rem',
            color: '#475569',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span>Date &amp; Time Paid:</span>
            <strong>{paidAt}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
            <span>Received By (Cashier):</span>
            <strong>{ticket.processor?.name || 'TMO Municipal Cashier'}</strong>
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.75rem', textAlign: 'center', color: '#64748b' }}>
            This serves as official proof of citation payment. Keep this receipt for your records.
          </p>
        </div>

        <div
          className="receipt-no-print"
          style={{
            marginTop: '18px',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
          }}
        >
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" onClick={() => window.print()}>
            🖨️ Print / Save Receipt
          </Button>
        </div>
      </div>
    </div>
  );
}
