export default function Form({ children, className = '', ...props }) {
  return <form className={className} {...props}>{children}</form>;
}
export function Field({ label, id, error, multiline, ...props }) {
  const Control = multiline ? 'textarea' : 'input';
  return <div className={multiline ? 'span-two' : undefined}><label htmlFor={id}>{label}{props.required ? ' *' : ''}</label>
    <Control id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...props} />
    {error && <small className="field-error" id={`${id}-error`}>{[].concat(error).join(' ')}</small>}
  </div>;
}
