export default function PatientFields({ values, onChange, today }) {
  return (
    <div className="patient-form-grid">
      <label className="admin-field">
        <span>Full name <b aria-hidden="true">*</b></span>
        <input autoComplete="name" maxLength={200} required value={values.full_name} onChange={onChange('full_name')} />
      </label>
      <label className="admin-field">
        <span>Mobile number <b aria-hidden="true">*</b></span>
        <input autoComplete="tel" inputMode="tel" maxLength={20} required value={values.mobile} onChange={onChange('mobile')} />
      </label>
      <label className="admin-field">
        <span>Date of birth</span>
        <input type="date" max={today} value={values.date_of_birth} onChange={onChange('date_of_birth')} />
      </label>
      <label className="admin-field">
        <span>Gender</span>
        <select value={values.gender} onChange={onChange('gender')}>
          <option value="">Not specified</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="other">Other</option>
          <option value="prefer_not_to_say">Prefer not to say</option>
        </select>
      </label>
      <label className="admin-field">
        <span>Alternate mobile</span>
        <input inputMode="tel" maxLength={20} value={values.alternate_mobile} onChange={onChange('alternate_mobile')} />
      </label>
      <label className="admin-field">
        <span>Email</span>
        <input type="email" autoComplete="email" maxLength={254} value={values.email} onChange={onChange('email')} />
      </label>
      <label className="admin-field">
        <span>Blood group</span>
        <select value={values.blood_group} onChange={onChange('blood_group')}>
          <option value="">Not specified</option>
          {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((group) => (
            <option value={group} key={group}>{group}</option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span>City / town</span>
        <input maxLength={150} value={values.city} onChange={onChange('city')} />
      </label>
      <label className="admin-field patient-field-wide">
        <span>Address</span>
        <textarea rows={2} value={values.address} onChange={onChange('address')} />
      </label>
      <label className="admin-field">
        <span>State</span>
        <input maxLength={100} value={values.state} onChange={onChange('state')} />
      </label>
      <label className="admin-field">
        <span>PIN code</span>
        <input inputMode="numeric" maxLength={6} value={values.pincode} onChange={onChange('pincode')} />
      </label>
      <label className="admin-field">
        <span>Emergency contact name</span>
        <input maxLength={200} value={values.emergency_contact_name} onChange={onChange('emergency_contact_name')} />
      </label>
      <label className="admin-field">
        <span>Emergency contact number</span>
        <input inputMode="tel" maxLength={20} value={values.emergency_contact_number} onChange={onChange('emergency_contact_number')} />
      </label>
    </div>
  );
}
