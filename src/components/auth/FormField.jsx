export default function FormField({ id, label, type = 'text', autoComplete, ...props }) {
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} type={type} autoComplete={autoComplete} {...props} />
    </div>
  );
}
