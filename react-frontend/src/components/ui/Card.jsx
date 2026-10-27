export default function Card({ title, subtitle, action, children, className = '', ...props }) {
  return <section className={`panel ${className}`} {...props}>
    {(title || action) && <div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p className="muted">{subtitle}</p>}</div>{action}</div>}
    {children}
  </section>;
}
