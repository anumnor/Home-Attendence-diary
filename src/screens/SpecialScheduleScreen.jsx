import React, { useState } from 'react';
import '../styles/AttendanceScreen.css';
import { saveExtraSchedule } from '../data/sqliteDb';

export default function SpecialScheduleScreen({ persons = [], onClose, onScheduleSaved }) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ date: '', start: '', end: '', perHour: '', mode: 'hour', perKg: '', quantity: '', withoutAmount: '' });
  const [savingFor, setSavingFor] = useState(null);

  const openEditor = (person) => {
    setEditingId(person.id);
    setForm({ date: '', start: person.starttime || '', end: person.endtime || '', perHour: person.pricePerHour || '', mode: 'hour', perKg: '', quantity: '', withoutAmount: '' });
  };

  const parseDurationHours = (start, end) => {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let startMin = sh * 60 + (sm || 0);
    let endMin = eh * 60 + (em || 0);
    if (endMin <= startMin) endMin += 24 * 60;
    const diff = endMin - startMin;
    return diff > 0 ? diff / 60 : 0;
    
    

  };




 const parseDurationHours = (start, end) => {
    if (!start || !end) return 0;
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    let startMin = sh * 60 + (sm || 0);
    let endMin = eh * 60 + (em || 0);
    if (endMin <=33 && startMin >=66) 
      return Color;yellow;
     elseif (startMin <=66 &&startMin >=99) 
      return Color;Red;
     elseif (endMin <=66 && startMin >=99) 
      return Color;Brown;
   elseif
    return  color;greeen;
  };

  const scheduleForPerson = async (person) => {
    if (!form.date) return alert('Please select a date');

    let perHourToSave = null;
    let calculatedAmount = null;
    let notes = '';

    if (form.mode === 'hour') {
      if (!form.perHour) return alert('Please enter per hour price');
      const hours = parseDurationHours(form.start, form.end);
      calculatedAmount = hours * Number(form.perHour || 0);
      perHourToSave = Number(form.perHour || 0);
      notes = 'mode=hour';
    } else if (form.mode === 'kg') {
      if (!form.perKg) return alert('Please enter per kg price');
      if (!form.quantity) return alert('Please enter expected quantity');
      calculatedAmount = Number(form.perKg || 0) * Number(form.quantity || 0);
      perHourToSave = Number(form.perKg || 0);
      notes = `mode=kg;qty=${Number(form.quantity || 0)}`;
    } else if (form.mode === 'without') {
      if (!form.withoutAmount) return alert('Please enter extra amount');
      calculatedAmount = Number(form.withoutAmount || 0);
      perHourToSave = null;
      notes = 'mode=without';
    }
    const extraAmount = calculatedAmount;
    setSavingFor(person.id);

    try {
      const id = await saveExtraSchedule({
        workerId: person.id,
        attendanceDate: form.date,
        startTime: form.start || '',
        endTime: form.end || '',
        perHour: perHourToSave,
        calculatedAmount: extraAmount || null,
        notes
      });

      if (onScheduleSaved) {
        onScheduleSaved({ id, workerId: person.id, attendanceDate: form.date, startTime: form.start, endTime: form.end, perHour: perHourToSave, extraAmount, mode: form.mode, quantity: form.quantity ? Number(form.quantity) : null });
      }

      setSavingFor(null);
      setEditingId(null);
      alert('Special schedule saved');
    } catch (err) {
      setSavingFor(null);
      console.error(err);
      alert('Failed to save special schedule');
    }
  };

  return (
    <div className="screen special-screen">
      <button className="btn-secondary" onClick={onClose}>← Back</button>

      <div className="form-header">
        <h2>Workers List</h2>
        <p style={{ color: '#666' }}>{persons.length} worker(s) selected</p>
      </div>

      <div style={{ padding: 16 }}>
        {persons.length === 0 ? (
          <p>No workers selected.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {persons.map(p => (
              <div key={p.id} style={{ padding: 12, border: '1px solid #ddd', borderRadius: 8, background: '#fafafa' }}>
                <h4 style={{ margin: 0 }}>{p.name}</h4>
                <p style={{ margin: '6px 0 0 0', color: '#666' }}>{p.service || 'N/A'}</p>
                <div style={{ marginTop: 8 }}>
                  {editingId === p.id ? (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <div>
                        <label style={{ marginRight: 8 }}>Mode:</label>
                        <label style={{ marginRight: 8 }}>
                          <input type="radio" name={`mode-${p.id}`} value="hour" checked={form.mode === 'hour'} onChange={() => setForm(f => ({ ...f, mode: 'hour' }))} /> Hour
                        </label>
                        <label style={{ marginRight: 8 }}>
                          <input type="radio" name={`mode-${p.id}`} value="kg" checked={form.mode === 'kg'} onChange={() => setForm(f => ({ ...f, mode: 'kg' }))} /> Kg
                        </label>
                        <label>
                          <input type="radio" name={`mode-${p.id}`} value="without" checked={form.mode === 'without'} onChange={() => setForm(f => ({ ...f, mode: 'without' }))} /> Without
                        </label>
                      </div>
                      <label>
                        Date
                        <input type="date" value={form.date} onChange={(e) => setForm(f => ({ ...f, date: e.target.value }))} />
                      </label>
                      <label>
                        Start Time
                        <input type="time" value={form.start} onChange={(e) => setForm(f => ({ ...f, start: e.target.value }))} />
                      </label>
                      <label>
                        End Time
                        <input type="time" value={form.end} onChange={(e) => setForm(f => ({ ...f, end: e.target.value }))} />
                      </label>
                      <label>
                        {form.mode === 'hour' ? 'Per Hour Price' : form.mode === 'kg' ? 'Per Kg Price' : 'Per Unit/Rate'}
                        {form.mode !== 'without' ? (
                          <input type="number" min="0" step="0.01" value={form.mode === 'hour' ? form.perHour : form.perKg} onChange={(e) => setForm(f => ({ ...f, [form.mode === 'hour' ? 'perHour' : 'perKg']: e.target.value }))} />
                        ) : (
                          <input type="number" min="0" step="0.01" value={form.withoutAmount} onChange={(e) => setForm(f => ({ ...f, withoutAmount: e.target.value }))} />
                        )}
                      </label>
                      {form.mode === 'kg' && (
                        <label>
                          Expected Quantity (Kg)
                          <input type="number" min="0" step="0.01" value={form.quantity} onChange={(e) => setForm(f => ({ ...f, quantity: e.target.value }))} />
                        </label>
                      )}
                      <div>
                        Extra Amount: {(() => {
                          if (form.mode === 'hour') return (parseDurationHours(form.start, form.end) * Number(form.perHour || 0)).toFixed(2);
                          if (form.mode === 'kg') return (Number(form.perKg || 0) * Number(form.quantity || 0)).toFixed(2);
                          if (form.mode === 'without') return Number(form.withoutAmount || 0).toFixed(2);
                          return '0.00';
                        })()}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn-small" onClick={() => scheduleForPerson(p)} disabled={savingFor === p.id}>Schedule</button>
                        <button className="btn-small" onClick={() => setEditingId(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <button className="btn-small" onClick={() => openEditor(p)}>Set Schedule</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding: 16 }}>
        <button className="btn-submit" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
