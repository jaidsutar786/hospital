import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useHospital } from '../context/useHospital';
import { getApiError } from '../services/auth';
import PrescriptionPrintDocument from './PrescriptionPrintDocument';
import {
  createPrescription,
  getMedicineSuggestions,
  getPrescription,
  getPrescriptions,
  updatePrescription,
} from '../services/prescriptions';

const dosageOptions = ['1 Tablet', '2 Tablets', '5 ml', '1 Capsule'];
const frequencyOptions = [
  { value: '1-0-0', label: '1-0-0' },
  { value: '0-1-0', label: '0-1-0' },
  { value: '0-0-1', label: '0-0-1' },
  { value: '1-0-1', label: '1-0-1' },
  { value: '1-1-1', label: '1-1-1' },
  { value: 'sos', label: 'SOS' },
];
const durationOptions = [1, 3, 5, 7, 10, 15];
const foodOptions = ['Before Food', 'After Food', 'With Food', 'At Bedtime', 'As Directed'];
const legacyFrequencyLabels = {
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

let nextMedicineId = 0;

function emptyMedicine() {
  return {
    clientId: `new-medicine-${nextMedicineId++}`,
    medicine_name: '',
    generic_name: '',
    strength: '',
    usage_instructions: '',
    dosage: '',
    dosageCustom: false,
    frequency: '',
    frequency_detail: '',
    frequencyCustom: false,
    duration_value: '',
    duration_unit: '',
    durationCustom: false,
    timing_instructions: '',
    foodCustom: false,
    route: '',
    route_detail: '',
    quantity: '',
    quantity_unit: '',
    additional_instructions: '',
  };
}

function structuredInstructions(medicine) {
  const frequency = medicine.frequency === 'other'
    ? medicine.frequency_detail
    : (
      frequencyOptions.find((option) => option.value === medicine.frequency)?.label
      || legacyFrequencyLabels[medicine.frequency]
      || medicine.frequency
    );
  const durationUnit = medicine.duration_unit
    ? `${medicine.duration_unit.slice(0, -1)}${Number(medicine.duration_value) === 1 ? '' : 's'}`
    : '';
  return [
    medicine.dosage,
    frequency,
    medicine.duration_value ? `${medicine.duration_value} ${durationUnit}` : '',
    medicine.timing_instructions,
  ].filter(Boolean).join(', ');
}

function medicineValues(medicine) {
  const duration = Number(medicine.duration_value);
  const legacyInstructions = !medicine.usage_instructions
    ? structuredInstructions(medicine)
    : '';
  return {
    ...emptyMedicine(),
    ...medicine,
    clientId: medicine.id || `saved-medicine-${medicine.id}`,
    usage_instructions: medicine.usage_instructions || legacyInstructions,
    legacyInstructions: Boolean(legacyInstructions),
    duration_value: medicine.duration_value === null || medicine.duration_value === undefined
      ? ''
      : String(medicine.duration_value),
    duration_unit: medicine.duration_unit || '',
    quantity: medicine.quantity === null || medicine.quantity === undefined
      ? ''
      : String(medicine.quantity),
    dosageCustom: Boolean(medicine.dosage && !dosageOptions.includes(medicine.dosage)),
    frequencyCustom: medicine.frequency === 'other',
    durationCustom: Boolean(medicine.duration_value) && !(
      medicine.duration_unit === 'days'
      && durationOptions.includes(duration)
    ),
    foodCustom: Boolean(
      medicine.timing_instructions
      && !foodOptions.includes(medicine.timing_instructions)
    ),
  };
}

function serializeMedicine(medicine) {
  const values = {
    ...medicine,
    duration_value: medicine.duration_value ? Number(medicine.duration_value) : null,
  };
  delete values.clientId;
  delete values.legacyInstructions;
  delete values.dosageCustom;
  delete values.frequencyCustom;
  delete values.durationCustom;
  delete values.foodCustom;
  if (medicine.legacyInstructions) delete values.usage_instructions;
  if (!values.route) delete values.route;
  if (!values.quantity) delete values.quantity;
  if (!values.quantity_unit) delete values.quantity_unit;
  return values;
}

function dateLabel(value) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function ChoiceButtons({ label, options, value, onChange, disabled }) {
  return (
    <div className="prescription-choice-group" role="group" aria-label={label}>
      <span className="prescription-field-label">{label}</span>
      <div className="prescription-choice-list">
        {options.map((option) => {
          const optionValue = typeof option === 'string' ? option : option.value;
          const optionLabel = typeof option === 'string' ? option : option.label;
          return (
            <button
              className={`prescription-choice${value === optionValue ? ' is-selected' : ''}`}
              type="button"
              key={optionValue}
              aria-pressed={value === optionValue}
              disabled={disabled}
              onClick={() => onChange(optionValue)}
            >
              {optionLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MedicineNameField({ medicine, onChange, disabled }) {
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState({ query: '', results: [], error: '' });
  const searchValue = medicine.medicine_name.trim();

  useEffect(() => {
    if (!focused || searchValue.length < 2) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      getMedicineSuggestions(searchValue)
        .then((results) => {
          if (active) setSuggestions({ query: searchValue, results, error: '' });
        })
        .catch((error) => {
          if (active) {
            setSuggestions({
              query: searchValue,
              results: [],
              error: getApiError(error),
            });
          }
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [focused, searchValue]);

  const visibleSuggestions = suggestions.query === searchValue
    ? suggestions.results
    : [];
  const visibleError = suggestions.query === searchValue ? suggestions.error : '';

  return (
    <div className="prescription-medicine-search">
      <label className="admin-field">
        <span>Medicine name</span>
        <input
          required
          autoComplete="off"
          value={medicine.medicine_name}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), 120)}
          onChange={(event) => onChange({
            ...medicine,
            medicine_name: event.target.value,
          })}
        />
      </label>
      {focused && visibleSuggestions.length > 0 && (
        <div className="prescription-suggestion-list" role="listbox" aria-label="Previous medicine names">
          {visibleSuggestions.map((suggestion) => (
            <button
              type="button"
              role="option"
              aria-selected="false"
              key={`${suggestion.medicine_name}-${suggestion.generic_name}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange({
                  ...medicine,
                  medicine_name: suggestion.medicine_name,
                  generic_name: suggestion.generic_name || medicine.generic_name,
                });
                setFocused(false);
              }}
            >
              {suggestion.medicine_name}
              {suggestion.generic_name && <small>{suggestion.generic_name}</small>}
            </button>
          ))}
        </div>
      )}
      {focused && visibleError && <p className="prescription-search-error" role="status">{visibleError}</p>}
      <span className="prescription-help-text">Search your previous entries or type a new name.</span>
    </div>
  );
}

function MedicineCard({ medicine, index, onChange, onRemove, canRemove, disabled }) {
  const update = (values) => onChange(index, medicine.legacyInstructions
    ? { ...values, usage_instructions: structuredInstructions(values) }
    : values);
  const updateInstructions = (value) => onChange(index, {
    ...medicine,
    usage_instructions: value,
    legacyInstructions: false,
    ...(medicine.legacyInstructions ? {
      dosage: '',
      dosageCustom: false,
      frequency: '',
      frequency_detail: '',
      frequencyCustom: false,
      duration_value: '',
      duration_unit: '',
      durationCustom: false,
      timing_instructions: '',
      foodCustom: false,
    } : {}),
  });
  const selectDosage = (value) => update({
    ...medicine,
    dosage: value === 'custom'
      ? (medicine.dosageCustom ? medicine.dosage : '')
      : value,
    dosageCustom: value === 'custom',
  });
  const selectFrequency = (value) => update({
    ...medicine,
    frequency: value,
    frequency_detail: value === 'other' ? medicine.frequency_detail : '',
    frequencyCustom: value === 'other',
  });
  const selectDuration = (value) => update(
    value === 'custom'
      ? { ...medicine, durationCustom: true }
      : {
        ...medicine,
        duration_value: String(value),
        duration_unit: 'days',
        durationCustom: false,
      },
  );
  const selectFood = (value) => update({
    ...medicine,
    timing_instructions: value === 'custom'
      ? (medicine.foodCustom ? medicine.timing_instructions : '')
      : value,
    foodCustom: value === 'custom',
  });

  return (
    <article className="prescription-medicine-card">
      <div className="prescription-medicine-card-heading">
        <h3>Medicine {index + 1}</h3>
        {canRemove && (
          <button
            className="prescription-remove-button"
            type="button"
            disabled={disabled}
            onClick={() => onRemove(index)}
          >
            Remove
          </button>
        )}
      </div>
      <MedicineNameField
        medicine={medicine}
        onChange={(values) => update(values)}
        disabled={disabled}
      />
      <label className="admin-field">
        <span>How to take it?</span>
        <input
          required
          maxLength="1000"
          value={medicine.usage_instructions}
          disabled={disabled}
          onChange={(event) => updateInstructions(event.target.value)}
        />
      </label>
      <details className="prescription-more-details">
        <summary>More details (optional)</summary>
        <div className="prescription-more-fields">
          <ChoiceButtons
            label="Dosage"
            options={[...dosageOptions, { value: 'custom', label: 'Custom' }]}
            value={medicine.dosageCustom ? 'custom' : medicine.dosage}
            onChange={selectDosage}
            disabled={disabled}
          />
          {medicine.dosageCustom && (
            <label className="admin-field">
              <span>Custom dosage</span>
              <input
                value={medicine.dosage}
                disabled={disabled}
                onChange={(event) => update({ ...medicine, dosage: event.target.value })}
              />
            </label>
          )}
          <ChoiceButtons
            label="Frequency"
            options={[...frequencyOptions, { value: 'other', label: 'Custom' }]}
            value={medicine.frequencyCustom ? 'other' : medicine.frequency}
            onChange={selectFrequency}
            disabled={disabled}
          />
          {medicine.frequency && !medicine.frequencyCustom && !frequencyOptions.some(
            (option) => option.value === medicine.frequency,
          ) && (
            <p className="prescription-help-text">
              Previously saved frequency: {legacyFrequencyLabels[medicine.frequency] || medicine.frequency}
            </p>
          )}
          {medicine.frequencyCustom && (
            <label className="admin-field">
              <span>Custom frequency</span>
              <input
                value={medicine.frequency_detail}
                disabled={disabled}
                onChange={(event) => update({
                  ...medicine,
                  frequency_detail: event.target.value,
                })}
              />
            </label>
          )}
          <ChoiceButtons
            label="Duration"
            options={[
              ...durationOptions.map((days) => ({ value: String(days), label: `${days} Day${days === 1 ? '' : 's'}` })),
              { value: 'custom', label: 'Custom' },
            ]}
            value={medicine.durationCustom ? 'custom' : String(medicine.duration_value)}
            onChange={selectDuration}
            disabled={disabled}
          />
          {medicine.durationCustom && (
            <div className="prescription-custom-duration">
              <label className="admin-field">
                <span>Custom duration</span>
                <input
                  type="number"
                  min="1"
                  max="3650"
                  value={medicine.duration_value}
                  disabled={disabled}
                  onChange={(event) => update({
                    ...medicine,
                    duration_value: event.target.value,
                  })}
                />
              </label>
              <label className="admin-field">
                <span>Unit</span>
                <select
                  value={medicine.duration_unit}
                  disabled={disabled}
                  onChange={(event) => update({
                    ...medicine,
                    duration_unit: event.target.value,
                  })}
                >
                  <option value="">Select unit</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                </select>
              </label>
            </div>
          )}
          <ChoiceButtons
            label="Food instructions"
            options={[...foodOptions, { value: 'custom', label: 'Custom' }]}
            value={medicine.foodCustom ? 'custom' : medicine.timing_instructions}
            onChange={selectFood}
            disabled={disabled}
          />
          {medicine.foodCustom && (
            <label className="admin-field">
              <span>Custom food instruction</span>
              <input
                value={medicine.timing_instructions}
                disabled={disabled}
                onChange={(event) => update({
                  ...medicine,
                  timing_instructions: event.target.value,
                })}
              />
            </label>
          )}
        </div>
      </details>
    </article>
  );
}

export default function PrescriptionPanel({
  visit,
  canAccess,
  canCompleteVisit,
  clinicalDetails,
  onCompleteWithoutPrescription,
  onVisitCompleted,
}) {
  const { selectedMembership } = useHospital();
  const [record, setRecord] = useState(null);
  const [items, setItems] = useState([emptyMedicine()]);
  const [removedItemIds, setRemovedItemIds] = useState([]);
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState('');
  const hospitalId = selectedMembership?.hospital_id;
  const requestKey = `${visit.id}:${hospitalId}:${reloadKey}`;

  useEffect(() => {
    let active = true;
    getPrescriptions({ visit_id: visit.id, page_size: 1 })
      .then(async (page) => {
        const summary = page.results[0];
        if (!summary) return null;
        return getPrescription(summary.id);
      })
      .then((prescription) => {
        if (!active) return;
        setRecord(prescription);
        setItems(prescription
          ? prescription.medicine_items.map(medicineValues)
          : [emptyMedicine()]);
        setRemovedItemIds([]);
        setAdditionalInstructions(prescription?.general_instructions || '');
        setError('');
        setLoadedKey(requestKey);
      })
      .catch((requestError) => {
        if (active) {
          setRecord(null);
          setError(getApiError(requestError));
          setLoadedKey(requestKey);
        }
      });
    return () => { active = false; };
  }, [requestKey, visit.id]);

  const loading = loadedKey !== requestKey;
  const currentRecord = loading ? null : record;
  const isCancelled = currentRecord?.status === 'cancelled';
  const canEdit = canAccess
    && !isCancelled
    && (currentRecord ? currentRecord.can_edit : visit.status === 'in_progress');
  const hasSavedPrescription = Boolean(currentRecord && !isCancelled);
  const hasMedicineInput = !isCancelled && items.some((item) => (
    [
      item.medicine_name,
      item.generic_name,
      item.strength,
      item.usage_instructions,
      item.dosage,
      item.frequency,
      item.frequency_detail,
      item.duration_value,
      item.timing_instructions,
      item.route,
      item.route_detail,
      item.quantity,
      item.quantity_unit,
      item.additional_instructions,
    ].some((value) => String(value ?? '').trim())
  ));
  const hasPrescriptionContent = hasSavedPrescription
    || hasMedicineInput
    || (!isCancelled && additionalInstructions.trim());

  const updateItem = (index, value) => {
    setItems((current) => current.map((item, itemIndex) => (
      itemIndex === index ? value : item
    )));
  };

  const removeItem = (index) => {
    const removed = items[index];
    if (removed?.id) setRemovedItemIds((ids) => [...ids, removed.id]);
    setItems((current) => current.filter((_item, itemIndex) => itemIndex !== index));
  };

  const save = async () => {
    if (saving) return;
    if (!hasPrescriptionContent) {
      if (!canCompleteVisit || !onCompleteWithoutPrescription) return;
      setSaving(true);
      setError('');
      setNotice('');
      try {
        await onCompleteWithoutPrescription();
        onVisitCompleted();
        setNotice('Visit completed without a prescription.');
      } catch (requestError) {
        setError(getApiError(requestError));
      } finally {
        setSaving(false);
      }
      return;
    }
    if (!canEdit) return;
    const incompleteIndex = items.findIndex((item) => (
      !item.medicine_name.trim() || !item.usage_instructions.trim()
    ));
    if (incompleteIndex !== -1) {
      setError(`Medicine ${incompleteIndex + 1}: enter the name and how-to instructions.`);
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    const payload = {
      general_instructions: additionalInstructions,
      medicine_items: items.map(serializeMedicine),
      ...(canCompleteVisit ? {
        complete_visit: true,
        ...(clinicalDetails ? { clinical_details: clinicalDetails } : {}),
      } : {}),
      ...(record ? { remove_item_ids: removedItemIds } : {}),
    };
    try {
      const saved = record
        ? await updatePrescription(record.id, payload)
        : await createPrescription({ visit_id: visit.id, ...payload });
      setRecord(saved);
      setItems(saved.medicine_items.map(medicineValues));
      setRemovedItemIds([]);
      setAdditionalInstructions(saved.general_instructions || '');
      if (canCompleteVisit) onVisitCompleted(clinicalDetails);
      setNotice(canCompleteVisit
        ? 'Prescription saved and visit completed.'
        : (record ? 'Prescription changes saved.' : 'Prescription saved.'));
    } catch (requestError) {
      setError(getApiError(requestError));
      if (requestError.response?.status === 409) {
        setReloadKey((key) => key + 1);
      }
    } finally {
      setSaving(false);
    }
  };

  const printPrescription = () => window.print();

  if (!canAccess) return null;

  return (
    <>
      <section className="admin-panel patient-form prescription-panel" aria-labelledby="prescription-panel-heading">
        <div className="prescription-panel-heading">
          <div>
            <h2 className="visit-panel-title" id="prescription-panel-heading">Prescription</h2>
          </div>
          {currentRecord && (
            <div className="prescription-panel-actions">
              <button
                className="admin-action-button prescription-print-button no-print"
                type="button"
                onClick={printPrescription}
              >
                <Printer size={15} aria-hidden="true" />
                Print prescription
              </button>
              <span className="static-status">
                {currentRecord.status === 'cancelled' ? 'Cancelled' : 'Saved'}
              </span>
            </div>
          )}
        </div>

        {currentRecord && (
          <p className="prescription-reference">
            Prescription {currentRecord.prescription_number} · {dateLabel(currentRecord.prescription_date)}
          </p>
        )}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {notice && <p className="auth-success" role="status">{notice}</p>}
        {loading ? (
          <p className="patient-state-panel" role="status">Loading prescription…</p>
        ) : error && !record ? (
          <button
            className="admin-action-button"
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Try again
          </button>
        ) : !currentRecord && visit.status !== 'in_progress' ? (
          <p className="patient-history-empty" role="status">No prescription is saved for this visit.</p>
        ) : (
          <>
            <div className="prescription-items">
              {items.map((medicine, index) => (
                <MedicineCard
                  key={medicine.id || medicine.clientId}
                  medicine={medicine}
                  index={index}
                  onChange={updateItem}
                  onRemove={removeItem}
                  canRemove={canEdit && items.length > 1}
                  disabled={!canEdit || saving}
                />
              ))}
            </div>
            {canEdit && (
              <button
                className="admin-action-button prescription-add-button"
                type="button"
                disabled={saving}
                onClick={() => setItems((current) => [...current, emptyMedicine()])}
              >
                + Add medicine
              </button>
            )}
            <label className="admin-field">
              <span>Additional doctor instructions (optional)</span>
              <textarea
                rows="3"
                value={additionalInstructions}
                disabled={!canEdit || saving}
                onChange={(event) => setAdditionalInstructions(event.target.value)}
              />
            </label>
            {(canEdit || canCompleteVisit) && (
              <div className="patient-form-actions visit-actions">
                <button
                  className="auth-submit"
                  type="button"
                  disabled={saving
                    || (!canEdit && hasPrescriptionContent)
                    || (!hasPrescriptionContent && !canCompleteVisit)}
                  onClick={save}
                >
                  {saving
                    ? 'Saving…'
                    : (hasPrescriptionContent
                      ? (canCompleteVisit
                        ? 'Save prescription & complete visit'
                        : 'Save changes')
                      : 'Complete visit without prescription')}
                </button>
              </div>
            )}
            {record && (
              <Link className="patient-row-link" to={`/visits/${record.visit}`}>
                Visit details
              </Link>
            )}
          </>
        )}
      </section>
      {currentRecord && <PrescriptionPrintDocument record={currentRecord} />}
    </>
  );
}
