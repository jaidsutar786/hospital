export default function AuthShell({ eyebrow = 'PATIENT CARE, MADE SIMPLE', title, description, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand" aria-label="MediRecord">
          <span className="auth-brand-mark">M</span>
          <span>MediRecord</span>
        </div>
        <p className="auth-eyebrow">{eyebrow}</p>
        <h1 id="auth-title">{title}</h1>
        {description && <p className="auth-description">{description}</p>}
        {children}
        {footer && <div className="auth-footer">{footer}</div>}
      </section>
      <p className="auth-privacy">Your healthcare workspace, protected.</p>
    </main>
  );
}
