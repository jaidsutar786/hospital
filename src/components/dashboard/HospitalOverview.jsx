function joinLocation(hospital) {
  return [hospital.village, hospital.district, hospital.state, hospital.pincode]
    .filter(Boolean)
    .join(', ');
}

export default function HospitalOverview({ hospital }) {
  const address = [hospital.address, joinLocation(hospital)].filter(Boolean).join(', ');
  const details = [
    ['Hospital code', hospital.code],
    ['Approval status', hospital.status],
    ['Email', hospital.email],
    ['Contact number', hospital.phone],
    ['Address', address],
  ];

  return (
    <section className="dashboard-panel" aria-labelledby="hospital-overview-title">
      <div className="dashboard-panel-heading">
        <div>
          <h2 id="hospital-overview-title">Hospital overview</h2>
          <p>Contact and location details</p>
        </div>
      </div>
      <dl className="hospital-overview-details">
        {details.map(([label, value]) => (
          <div className="hospital-overview-item" key={label}>
            <dt>{label}</dt>
            <dd>{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
