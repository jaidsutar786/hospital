import { createPortal } from 'react-dom';

const frequencyLabels = {
  '1-0-0': '1-0-0',
  '0-1-0': '0-1-0',
  '0-0-1': '0-0-1',
  '1-0-1': '1-0-1',
  '1-1-1': '1-1-1',
  sos: 'SOS',
  once_daily: 'Once daily',
  twice_daily: 'Twice daily',
  three_times_daily: 'Three times daily',
  four_times_daily: 'Four times daily',
  every_4_hours: 'Every 4 hours',
  every_6_hours: 'Every 6 hours',
  every_8_hours: 'Every 8 hours',
  every_12_hours: 'Every 12 hours',
  as_needed: 'As needed',
  as_directed: 'As directed',
};

function formatDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));
}

function ageAtDate(dateOfBirth, referenceDate) {
  if (!dateOfBirth || !referenceDate) return '';
  const birth = new Date(`${dateOfBirth.slice(0, 10)}T00:00:00`);
  const referenceParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(referenceDate));
  const reference = Object.fromEntries(
    referenceParts.map((part) => [part.type, Number(part.value)]),
  );
  let age = reference.year - birth.getFullYear();
  const beforeBirthday = (
    reference.month - 1 < birth.getMonth()
    || (reference.month - 1 === birth.getMonth() && reference.day < birth.getDate())
  );
  if (beforeBirthday) age -= 1;
  return age >= 0 ? `${age} years` : '';
}

function PrintField({ label, value }) {
  if (!value) return null;
  return (
    <div className="prescription-print-field">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function medicineFrequency(medicine) {
  if (medicine.frequency === 'other') return medicine.frequency_detail;
  return frequencyLabels[medicine.frequency] || medicine.frequency;
}

function medicineRoute(medicine) {
  if (!medicine.route) return '';
  const route = formatLabel(medicine.route);
  return medicine.route === 'other' && medicine.route_detail
    ? `${route}: ${medicine.route_detail}`
    : route;
}

function medicineDuration(medicine) {
  if (!medicine.duration_value || !medicine.duration_unit) return '';
  const unit = Number(medicine.duration_value) === 1
    ? medicine.duration_unit.replace(/s$/, '')
    : medicine.duration_unit;
  return `${medicine.duration_value} ${unit}`;
}

function formatLabel(value) {
  return value
    ? value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    : '';
}

function PrescriptionPrintDocument({ record }) {
  if (!record) return null;
  const age = ageAtDate(record.patient_date_of_birth, record.prescription_date);
  const gender = formatLabel(record.patient_gender);
  const hospitalContact = [record.hospital_phone, record.hospital_email].filter(Boolean).join(' · ');

  return createPortal(
    <div className="prescription-print-portal">
      <article className="prescription-print" aria-label="Printable prescription">
        <header className={`prescription-print-hospital${record.hospital_logo_url ? ' has-logo' : ''}`}>
          {record.hospital_logo_url && (
            <img
              className="prescription-print-logo"
              src={record.hospital_logo_url}
              alt={`${record.hospital_name} logo`}
              onError={(event) => { event.currentTarget.style.display = 'none'; }}
            />
          )}
          <div className="prescription-print-hospital-details">
            <h1>{record.hospital_name}</h1>
            {record.hospital_address && <p>{record.hospital_address}</p>}
            {hospitalContact && <p>{hospitalContact}</p>}
          </div>
          <div className="prescription-print-reference">
            <strong>{record.prescription_number}</strong>
            <span>{formatDate(record.prescription_date)}</span>
          </div>
        </header>

        {record.status === 'cancelled' && (
          <p className="prescription-print-cancelled">CANCELLED PRESCRIPTION</p>
        )}

        <section className="prescription-print-section">
          <h2>Patient information</h2>
          <div className="prescription-print-grid">
            <PrintField label="Patient name" value={record.patient_name} />
            <PrintField label="Patient ID" value={record.patient_number} />
            <PrintField label="Age" value={age} />
            <PrintField label="Gender" value={gender} />
            <PrintField label="Visit number" value={record.visit_number} />
            <PrintField label="Visit date" value={formatDate(record.visit_datetime)} />
          </div>
        </section>

        <section className="prescription-print-section prescription-print-doctor">
          <div>
            <span>Prescribing doctor</span>
            <strong>{record.prescribing_doctor_name || 'Doctor'}</strong>
          </div>
          <span>Doctor</span>
        </section>

        <section className="prescription-print-section">
          <h2>Prescription</h2>
          <div className="prescription-print-medicines">
            {record.medicine_items.map((medicine, index) => (
              <article className="prescription-print-medicine" key={medicine.id}>
                <div className="prescription-print-medicine-title">
                  <span>{index + 1}</span>
                  <div>
                    <h3>{medicine.medicine_name}</h3>
                    {[medicine.generic_name, medicine.strength].filter(Boolean).join(' · ') && (
                      <p>{[medicine.generic_name, medicine.strength].filter(Boolean).join(' · ')}</p>
                    )}
                  </div>
                </div>
                <div className="prescription-print-grid">
                  <PrintField label="Dosage" value={medicine.dosage} />
                  <PrintField label="Route" value={medicineRoute(medicine)} />
                  <PrintField label="Frequency" value={medicineFrequency(medicine)} />
                  <PrintField label="Duration" value={medicineDuration(medicine)} />
                  <PrintField label="Food instructions" value={medicine.timing_instructions} />
                  <PrintField
                    label="Quantity"
                    value={[medicine.quantity, medicine.quantity_unit].filter(Boolean).join(' ')}
                  />
                </div>
                {medicine.usage_instructions && (
                  <div className="prescription-print-long-field">
                    <span>Directions</span>
                    <p>{medicine.usage_instructions}</p>
                  </div>
                )}
                {medicine.additional_instructions && (
                  <div className="prescription-print-long-field">
                    <span>Additional medicine instructions</span>
                    <p>{medicine.additional_instructions}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        {record.general_instructions && (
          <section className="prescription-print-section prescription-print-general-instructions">
            <h2>Additional instructions</h2>
            <p>{record.general_instructions}</p>
          </section>
        )}

        <footer className="prescription-print-signature">
          <div className="prescription-print-signature-line" />
          <strong>{record.prescribing_doctor_name || 'Prescribing doctor'}</strong>
          <span>Doctor's signature</span>
        </footer>
      </article>
    </div>,
    document.body,
  );
}

export default PrescriptionPrintDocument;
