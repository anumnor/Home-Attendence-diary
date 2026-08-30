 import React, { useEffect, useState } from 'react';
import '../styles/AddPersonScreen.css';

const blankFormData = {
  id: null,
  name: '',
  gender: '',
  age: '',
  contact: '',
  service: '',
  fixedSalary: '',
  paperName: '',
  paperPrice: '',
  pricePerQuantity: '',
  pricePerHour: '',
  onceVisitAmount: '',
  installmentReminderDays: 1,
  starttime: '',
  endtime: ''
};


export default function AddPersonScreen({ goBack, onSave, initialPerson }) {
  const services = ['NewsPaper', 'MilkMan', 'Qari', 'Physiotherapist', 'Nurse', 'Tutor', 'Sweeper', 'Cleaner/Aya'];
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const dates = Array.from({ length: 31 }, (_, i) => i + 1);

  const [worktype, setWorktype] = useState(initialPerson?.worktype || 'weekly');
  const [selectedDaysWithTime, setSelectedDaysWithTime] = useState(initialPerson?.daysWithTime || {});
  const [selectedDatesWithTime, setSelectedDatesWithTime] = useState(initialPerson?.datesWithTime || {});
  const [formData, setFormData] = useState(initialPerson ? {
    id: initialPerson.id,
    name: initialPerson.name || '',
    gender: initialPerson.gender || '',
    age: initialPerson.age ?? '',
    contact: initialPerson.contact || '',
    service: initialPerson.service || '',
    fixedSalary: initialPerson.fixedSalary ?? '',
    paperName: initialPerson.paperName || '',
    paperPrice: initialPerson.paperPrice ?? '',
    pricePerQuantity: initialPerson.pricePerQuantity ?? '',
    pricePerHour: initialPerson.pricePerHour ?? '',
    installmentReminderDays: initialPerson.installmentReminderDays ?? 1,
    onceVisitAmount: initialPerson.onceVisitAmount ?? initialPerson.pricePerQuantity ?? '',
    performanceRating: initialPerson.performanceRating ?? initialPerson.rating ?? '',
    starttime: initialPerson.starttime || '',
    endtime: initialPerson.endtime || ''
  } : { ...blankFormData, performanceRating: '' });
  const [customPaperEditing, setCustomPaperEditing] = useState(false);
  const [paperSelections, setPaperSelections] = useState(initialPerson?.paperSelections || []);
  const [customPaperName, setCustomPaperName] = useState('');
  const [customPaperPrice, setCustomPaperPrice] = useState('');
  const [onceVisitMode, setOnceVisitMode] = useState(initialPerson?.onceVisitMode || 'hour');
  const [onceVisitDate, setOnceVisitDate] = useState(initialPerson?.onceVisitDate || '');
  const [onceVisitStartTime, setOnceVisitStartTime] = useState(initialPerson?.onceVisitStartTime || '');
  const [onceVisitEndTime, setOnceVisitEndTime] = useState(initialPerson?.onceVisitEndTime || '');

  const getDateWithDayLabel = (dateNumber) => {
    const currentDate = new Date();
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), dateNumber);
    const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
    return `${dateNumber} (${weekday})`;
  };

  const getServiceKind = (service) => {
    const normalized = (service || '').toLowerCase();
    if (normalized.includes('newspap') || normalized.includes('newspaper')) return 'newspaper';
    if (normalized.includes('milk')) return 'milk';
    return 'hourly';
  };

  const requiresEndTime = (service) => {
    return getServiceKind(service) === 'hourly';
  };

  const updatePaperSelections = (nextSelections) => {
    setPaperSelections(nextSelections);
    setFormData(prev => ({
      ...prev,
      paperName: nextSelections.map(item => item.name).join(', '),
      paperPrice: nextSelections.reduce((sum, item) => sum + Number(item.price || 0), 0)
    }));
  };

  const handlePaperToggle = (paper) => {
    const exists = paperSelections.some((item) => item.name === paper.name);
    const nextSelections = exists
      ? paperSelections.filter((item) => item.name !== paper.name)
      : [...paperSelections, paper];
    updatePaperSelections(nextSelections);
  };

  const handleAddCustomPaper = () => {
    const trimmedName = customPaperName.trim();
    const parsedPrice = Number(customPaperPrice || 0);

    if (!trimmedName) {
      alert('Please enter a newspaper name');
      return;
    }

    const exists = paperSelections.some((item) => item.name.toLowerCase() === trimmedName.toLowerCase());
    const nextSelections = exists
      ? paperSelections
      : [...paperSelections, { name: trimmedName, price: parsedPrice }];

    updatePaperSelections(nextSelections);
    setCustomPaperName('');
    setCustomPaperPrice('');
    setCustomPaperEditing(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      if (name === 'service') {
        const nextForm = {
          ...prev,
          service: value,
          paperName: '',
          paperPrice: '',
          endtime: requiresEndTime(value) ? prev.endtime : ''
        };

        if (value !== 'NewsPaper') {
          setPaperSelections([]);
          setCustomPaperName('');
          setCustomPaperPrice('');
          setCustomPaperEditing(false);
        }

        return nextForm;
      }

      return {
        ...prev,
        [name]: value
      };
    });
  };

  const handleWorktypeChange = (e) => {
    const nextWorktype = e.target.value;
    setWorktype(nextWorktype);
    setSelectedDaysWithTime({});
    setSelectedDatesWithTime({});
    if (nextWorktype !== 'onceVisit') {
      setOnceVisitMode('hour');
      setOnceVisitDate('');
      setOnceVisitStartTime('');
      setOnceVisitEndTime('');
    }
  };

  const handleDayToggle = (day) => {
    setSelectedDaysWithTime(prev => {
      const newState = { ...prev };
      if (newState[day]) {
        delete newState[day];
      } else {
        newState[day] = { starttime: '', endtime: '' };
      }
      return newState;
    });
  };

  const handleDayTimeChange = (day, field, value) => {
    setSelectedDaysWithTime(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value
      }
    }));
  };

  const handleDateToggle = (date) => {
    setSelectedDatesWithTime(prev => {
      const newState = { ...prev };
      if (newState[date]) {
        delete newState[date];
      } else {
        newState[date] = { starttime: '', endtime: '' };
      }
      return newState;
    });
  };

  const handleDateTimeChange = (date, field, value) => {
    setSelectedDatesWithTime(prev => ({
      ...prev,
      [date]: {
        ...prev[date],
        [field]: value
      }
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.name && formData.contact && formData.service) {
      let submitData = {
        ...formData,
        worktype: worktype
      };

      if (worktype === 'daily') {
        if (!formData.starttime || (requiresEndTime(formData.service) && !formData.endtime)) {
          alert('Please set start time' + (requiresEndTime(formData.service) ? ' and end time' : '') + ' for daily work');
          return;
        }
      } else if (worktype === 'weekly' || worktype === 'hourly') {
        if (Object.keys(selectedDaysWithTime).length === 0) {
          alert(`Please select at least one day for ${worktype} work`);
          return;
        }
        const incompleteDay = Object.entries(selectedDaysWithTime).find(([_, time]) => !time.starttime || (requiresEndTime(formData.service) && !time.endtime));
        if (incompleteDay) {
          alert(`Please set start${requiresEndTime(formData.service) ? ' and end' : ''} time for ${incompleteDay[0]}`);
          return;
        }
        submitData.daysWithTime = selectedDaysWithTime;
      } else if (worktype === 'monthly') {
        if (Object.keys(selectedDaysWithTime).length === 0 && Object.keys(selectedDatesWithTime).length === 0) {
          alert('Please select at least one day or date for monthly work');
          return;
        }
        const incompleteDay = Object.entries(selectedDaysWithTime).find(([_, time]) => !time.starttime || (requiresEndTime(formData.service) && !time.endtime));
        const incompleteDate = Object.entries(selectedDatesWithTime).find(([_, time]) => !time.starttime || (requiresEndTime(formData.service) && !time.endtime));
        if (incompleteDay || incompleteDate) {
          alert(`Please set start${requiresEndTime(formData.service) ? ' and end' : ''} time for all selected days and dates`);
          return;
        }
        submitData.daysWithTime = selectedDaysWithTime;
        submitData.datesWithTime = selectedDatesWithTime;
      } else if (worktype === 'onceVisit') {
        if (!onceVisitDate) {
          alert('Please select a visit date for once visit work');
          return;
        }
        if (onceVisitMode === 'hour') {
          if (!onceVisitStartTime || (requiresEndTime(formData.service) && !onceVisitEndTime)) {
            alert('Please set start time' + (requiresEndTime(formData.service) ? ' and end time' : '') + ' for once visit');
            return;
          }
        } else if (onceVisitMode === 'without') {
          const fixedAmount = Number(formData.onceVisitAmount || formData.pricePerQuantity || 0);
          if (!fixedAmount || fixedAmount <= 0) {
            alert('Please enter an amount for without-mode once visit work');
            return;
          }
        }
        submitData.onceVisitDate = onceVisitDate;
        submitData.onceVisitMode = onceVisitMode;
        submitData.onceVisitStartTime = onceVisitStartTime;
        submitData.onceVisitEndTime = onceVisitEndTime;
      }

      // Calculate fixed salary from the selected schedule using the worker's rate type.
      const calculateHours = (startTime, endTime) => {
        if (!startTime || !endTime) return 0;
        const [startHour, startMin] = startTime.split(':').map(Number);
        const [endHour, endMin] = endTime.split(':').map(Number);
        const startMinutes = startHour * 60 + startMin;
        const endMinutes = endHour * 60 + endMin;
        return (endMinutes - startMinutes) / 60;
      };

      let totalHours = 0;
      let totalDays = 0;
      const serviceKind = getServiceKind(formData.service);
      const isMilkMan = serviceKind === 'milk';
      const isHourlyService = serviceKind === 'hourly';
      const PER_HOUR_RATE = worktype === 'hourly'
        ? Number(formData.pricePerHour || 0)
        : isHourlyService
          ? Number(formData.pricePerHour || 500)
          : 0;
      const PER_KG_RATE = isMilkMan ? Number(formData.pricePerQuantity || 200) : 0;

      if (worktype === 'daily') {
        if (requiresEndTime(formData.service)) {
          totalHours = calculateHours(formData.starttime, formData.endtime);
        } else {
          totalDays = 1;
        }
      } else if (worktype === 'weekly') {
        if (requiresEndTime(formData.service)) {
          Object.values(selectedDaysWithTime).forEach(time => {
            totalHours += calculateHours(time.starttime, time.endtime);
          });
        } else {
          totalDays = Object.keys(selectedDaysWithTime).length;
        }
      } else if (worktype === 'monthly') {
        if (requiresEndTime(formData.service)) {
          Object.values(selectedDatesWithTime).forEach(time => {
            totalHours += calculateHours(time.starttime, time.endtime);
          });
        } else {
          totalDays = Object.keys(selectedDatesWithTime).length; // Number of dates selected
        }
      } else if (worktype === 'hourly') {
        if (Object.keys(selectedDaysWithTime).length === 0) {
          alert('Please select at least one day for hourly work');
          return;
        }
        const incompleteDay = Object.entries(selectedDaysWithTime).find(([_, time]) => !time.starttime || (requiresEndTime(formData.service) && !time.endtime));
        if (incompleteDay) {
          alert(`Please set start${requiresEndTime(formData.service) ? ' and end' : ''} time for ${incompleteDay[0]}`);
          return;
        }
        if (!formData.pricePerHour || Number(formData.pricePerHour) <= 0) {
          alert('Please enter an hourly rate for hourly work');
          return;
        }
        Object.values(selectedDaysWithTime).forEach(time => {
          totalHours += calculateHours(time.starttime, time.endtime);
        });
      } else if (worktype === 'onceVisit') {
        if (onceVisitMode === 'hour') {
          totalHours = calculateHours(onceVisitStartTime, onceVisitEndTime);
        } else {
          totalDays = 1;
        }
      } else if (worktype === 'monthlyDays') {
        if (requiresEndTime(formData.service)) {
          Object.values(selectedDaysWithTime).forEach(time => {
            totalHours += calculateHours(time.starttime, time.endtime);
          });
          Object.values(selectedDatesWithTime).forEach(time => {
            totalHours += calculateHours(time.starttime, time.endtime);
          });
        } else {
          totalDays = Object.keys(selectedDaysWithTime).length + Object.keys(selectedDatesWithTime).length;
        }
      }

      const fixedOnceVisitAmount = worktype === 'onceVisit' && onceVisitMode === 'without'
        ? Number(formData.onceVisitAmount || formData.pricePerQuantity || 0)
        : 0;

      submitData.pricePerHour = PER_HOUR_RATE;
      submitData.pricePerQuantity = worktype === 'onceVisit' && onceVisitMode === 'without'
        ? fixedOnceVisitAmount
        : PER_KG_RATE;
      submitData.onceVisitAmount = fixedOnceVisitAmount;
      submitData.fixedSalary = Number(formData.fixedSalary || 0);
      if (worktype === 'hourly') {
        submitData.fixedSalary = totalHours * PER_HOUR_RATE;
      }
      submitData.paperSelections = paperSelections;

      onSave(submitData);
      setFormData({ ...blankFormData });
      setWorktype('weekly');
      setSelectedDaysWithTime({});
      setSelectedDatesWithTime({});
      setOnceVisitMode('hour');
      setOnceVisitDate('');
      setOnceVisitStartTime('');
      setOnceVisitEndTime('');
      setPaperSelections([]);
      setCustomPaperName('');
      setCustomPaperPrice('');
      setCustomPaperEditing(false);
    } else {
      alert('Please fill in Name, Contact, and Service fields');
    }
  };

  return (
    <div className="screen">
      <button className="btn-secondary" onClick={goBack}>← Back</button>
      
      <div className="form-header">
        <h2>Add New Person</h2>
      </div>

      <form onSubmit={handleSubmit} className="add-person-form">
        {/* Name Field */}
        <div className="form-group">
          <label htmlFor="name">Name *</label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Enter person name"
            required
          />
        </div>

        {/* Gender Field */}
        <div className="form-group">
          <label htmlFor="gender">Gender</label>
          <select id="gender" name="gender" value={formData.gender} onChange={handleChange}>
            <option value="">Select Gender</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {/* Contact Field */}
        <div className="form-group">
          <label htmlFor="contact">Contact *</label>
          <input
            type="text"
            id="contact"
            name="contact"
            value={formData.contact}
            onChange={handleChange}
            placeholder="Enter contact number"
            required
          />
        </div>

        {/* Service Dropdown */}
        <div className="form-group">
          <label htmlFor="service">Service *</label>
          <select 
            id="service" 
            name="service" 
            value={formData.service} 
            onChange={handleChange}
            required
          >
            <option value="">Select Service</option>
            {services.map(service => (
              <option key={service} value={service}>{service}</option>
            ))}
          </select>
        </div>

       
        <div className="form-group">
          <label htmlFor="performanceRating">Performance Rating</label>
          <input
            type="number"
            id="performanceRating"
            name="performanceRating"
            value={formData.performanceRating ?? ''}
            onChange={handleChange}
            placeholder="Enter 0-5"
            min="0"
            max="5"
            step="1"
          />
        </div>

        <div className="form-group">
          <label htmlFor="fixedSalary">Fixed Salary *</label>
          <input
            type="number"
            id="fixedSalary"
            name="fixedSalary"
            value={formData.fixedSalary}
            onChange={handleChange}
            placeholder="Enter fixed salary"
            min="0"
            step="0.01"
            required={worktype !== 'hourly'}
          />
        </div>

        {/* <div className="form-group">
          <label htmlFor="installmentReminderDays">Installment reminder (days before)</label>
          <input
            type="number"
            id="installmentReminderDays"
            name="installmentReminderDays"
            value={formData.installmentReminderDays}
            onChange={handleChange}
            placeholder="Days before due to remind"
            min="0"
            step="1"
          />
        </div> */}

        {/* Newspaper picker when service is NewsPaper */}
        {formData.service === 'NewsPaper' && (
          <div className="form-group">
            <label>Newspaper</label>
            <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
              {[
                { name: 'Jung', price: 10 },
                { name: 'Maxian', price: 12 },
                { name: 'Nawai Waqt', price: 11 }
              ].map((paper) => (
                <label key={paper.name} className="worktype-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={paperSelections.some((item) => item.name === paper.name)}
                    onChange={() => handlePaperToggle(paper)}
                  />
                  <span>{paper.name} — PKR {paper.price}</span>
                </label>
              ))}
              <button type="button" className="btn-small" onClick={() => setCustomPaperEditing(true)}>+ Other</button>
            </div>

            {customPaperEditing && (
              <div style={{marginTop:8, display:'flex', gap:8, flexWrap:'wrap'}}>
                <input type="text" placeholder="Newspaper name" value={customPaperName} onChange={(e)=>setCustomPaperName(e.target.value)} />
                <input type="number" placeholder="Price" min="0" step="0.01" value={customPaperPrice} onChange={(e)=>setCustomPaperPrice(e.target.value)} />
                <button type="button" className="btn-small" onClick={handleAddCustomPaper}>Add</button>
              </div>
            )}

            {paperSelections.length > 0 && (
              <div style={{marginTop:8, display:'flex', gap:8, flexWrap:'wrap'}}>
                {paperSelections.map((paper) => (
                  <span key={paper.name} style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'4px 8px', border:'1px solid #ddd', borderRadius: 999, background:'#f9f9f9' }}>
                    <strong>{paper.name}</strong> — PKR {paper.price}
                    <button type="button" className="btn-small" onClick={() => handlePaperToggle(paper)} style={{ padding:'2px 6px' }}>×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Age Field */}
        <div className="form-group">
          <label htmlFor="age">Age</label>
          <input
            type="number"
            id="age"
            name="age"
            value={formData.age}
            onChange={handleChange}
            placeholder="Enter age"
            min="0"
          />
        </div>


        {/* Work Type Selection */}
        <div className="form-group">
          <label>Work Type *</label>
          <div className="worktype-options">
            <label className="worktype-label">
              <input
                type="radio"
                value="weekly"
                checked={worktype === 'weekly'}
                onChange={handleWorktypeChange}
              />
              Weekly
            </label>
            <label className="worktype-label">
              <input
                type="radio"
                value="hourly"
                checked={worktype === 'hourly'}
                onChange={handleWorktypeChange}
              />
              Hourly
            </label>
            <label className="worktype-label">
              <input
                type="radio"
                value="monthly"
                checked={worktype === 'monthly'}
                onChange={handleWorktypeChange}
              />
              Monthly
            </label>
            <label className="worktype-label">
              <input
                type="radio"
                value="onceVisit"
                checked={worktype === 'onceVisit'}
                onChange={handleWorktypeChange}
              />
              Once Visit
            </label>
          </div>
        </div>

        {worktype === 'onceVisit' && (
          <div className="worktype-section">
            <h4>Once Visit Setup</h4>
            <div className="form-group">
              <label>Visit Type</label>
              <div className="worktype-options">
                <label className="worktype-label">
                  <input
                    type="radio"
                    value="hour"
                    checked={onceVisitMode === 'hour'}
                    onChange={(e) => setOnceVisitMode(e.target.value)}
                  />
                  Hour
                </label>
                <label className="worktype-label">
                  <input
                    type="radio"
                    value="without"
                    checked={onceVisitMode === 'without'}
                    onChange={(e) => setOnceVisitMode(e.target.value)}
                  />
                  Without
                </label>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="onceVisitDate">Visit Date</label>
              <input
                type="date"
                id="onceVisitDate"
                value={onceVisitDate}
                onChange={(e) => setOnceVisitDate(e.target.value)}
              />
            </div>

            {onceVisitMode === 'hour' && (
              <div className="time-inputs">
                <div className="form-group">
                  <label htmlFor="onceVisitStartTime">Start Time</label>
                  <input
                    type="time"
                    id="onceVisitStartTime"
                    value={onceVisitStartTime}
                    onChange={(e) => setOnceVisitStartTime(e.target.value)}
                  />
                </div>
                {requiresEndTime(formData.service) && (
                  <div className="form-group">
                    <label htmlFor="onceVisitEndTime">End Time</label>
                    <input
                      type="time"
                      id="onceVisitEndTime"
                      value={onceVisitEndTime}
                      onChange={(e) => setOnceVisitEndTime(e.target.value)}
                    />
                  </div>
                )}
                <div className="form-group">
                  <label htmlFor="pricePerHour">Rate per Hour</label>
                  <input
                    type="number"
                    id="pricePerHour"
                    name="pricePerHour"
                    value={formData.pricePerHour}
                    onChange={handleChange}
                    placeholder="Enter hourly rate"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>
            )}

            {onceVisitMode === 'without' && (
              <>
                <div className="form-group">
                  <label htmlFor="onceVisitAmount">Amount</label>
                  <input
                    type="number"
                    id="onceVisitAmount"
                    name="onceVisitAmount"
                    value={formData.onceVisitAmount}
                    onChange={handleChange}
                    placeholder="Enter fixed amount"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="onceVisitStartTime">Start Time</label>
                  <input
                    type="time"
                    id="onceVisitStartTime"
                    name="onceVisitStartTime"
                    value={onceVisitStartTime}
                    onChange={(e) => setOnceVisitStartTime(e.target.value)}
                  />
                </div>
                {requiresEndTime(formData.service) && (
                  <div className="form-group">
                    <label htmlFor="onceVisitEndTime">End Time</label>
                    <input
                      type="time"
                      id="onceVisitEndTime"
                      name="onceVisitEndTime"
                      value={onceVisitEndTime}
                      onChange={(e) => setOnceVisitEndTime(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Daily Work Type */}
        {worktype === 'daily' && (
          <div className="worktype-section">
            <h4>Daily Work Timing</h4>
            <div className="time-inputs">
              <div className="form-group">
                <label htmlFor="starttime">Start Time</label>
                <input
                  type="time"
                  id="starttime"
                  name="starttime"
                  value={formData.starttime}
                  onChange={handleChange}
                />
              </div>
              {requiresEndTime(formData.service) && (
              <div className="form-group">
                <label htmlFor="endtime">End Time</label>
                <input
                  type="time"
                  id="endtime"
                  name="endtime"
                  value={formData.endtime}
                  onChange={handleChange}
                />
              </div>
            )}
            </div>
          </div>
        )}

        {worktype === 'hourly' && (
          <div className="worktype-section">
            <h4>Hourly Work Schedule</h4>
            <p className="section-info">Select the days you want to work and provide start/end times for each selected day.</p>
            <div className="days-grid">
              {days.map(day => (
                <div key={day} className="day-card">
                  <label className="day-checkbox">
                    <input
                      type="checkbox"
                      checked={!!selectedDaysWithTime[day]}
                      onChange={() => handleDayToggle(day)}
                    />
                    <span>{day}</span>
                  </label>
                  {selectedDaysWithTime[day] && (
                    <div className="day-times">
                      <input
                        type="time"
                        value={selectedDaysWithTime[day].starttime}
                        onChange={(e) => handleDayTimeChange(day, 'starttime', e.target.value)}
                        placeholder="Start Time"
                      />
                      {requiresEndTime(formData.service) && (
                        <input
                          type="time"
                          value={selectedDaysWithTime[day].endtime}
                          onChange={(e) => handleDayTimeChange(day, 'endtime', e.target.value)}
                          placeholder="End Time"
                        />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="form-group">
              <label htmlFor="pricePerHour">Hourly Rate</label>
              <input
                type="number"
                id="pricePerHour"
                name="pricePerHour"
                value={formData.pricePerHour}
                onChange={handleChange}
                placeholder="Enter hourly rate"
                min="0"
                step="0.01"
              />
            </div>
          </div>
        )}
        {/* Hourly Work Type */}
        {worktype === 'weekly' && (
          <div className="worktype-section">
            <h4>Weekly Work Schedule</h4>
            <p className="section-info">Select days and set time for each day</p>
            <div className="days-grid">
              {days.map(day => (
                <div key={day} className="day-card">
                  <label className="day-checkbox">
                    <input
                      type="checkbox"
                      checked={!!selectedDaysWithTime[day]}
                      onChange={() => handleDayToggle(day)}
                    />
                    <span>{day}</span>
                  </label>
                  {selectedDaysWithTime[day] && (
                    <div className="day-times">
                      <input
                        type="time"
                        value={selectedDaysWithTime[day].starttime}
                        onChange={(e) => handleDayTimeChange(day, 'starttime', e.target.value)}
                        placeholder="Start Time"
                      />
                      {requiresEndTime(formData.service) && (
                        <input
                          type="time"
                          value={selectedDaysWithTime[day].endtime}
                          onChange={(e) => handleDayTimeChange(day, 'endtime', e.target.value)}
                          placeholder="End Time"
                        />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Monthly Work Type */}
        {worktype === 'monthly' && (
          <div className="worktype-section">
            <h4>Monthly Work Schedule</h4>
            <div className="subsection">
              <h5>Select Dates in Month</h5>
              <p className="section-info">Select which dates and set time for each</p>
              <div className="dates-grid">
                {dates.map(date => (
                  <div key={date} className="date-card">
                    <label className="date-checkbox">
                      <input
                        type="checkbox"
                        checked={!!selectedDatesWithTime[date]}
                        onChange={() => handleDateToggle(date)}
                      />
                      <span>{getDateWithDayLabel(date)}</span>
                    </label>
                    {selectedDatesWithTime[date] && (
                      <div className="date-times">
                        <input
                          type="time"
                          value={selectedDatesWithTime[date].starttime}
                          onChange={(e) => handleDateTimeChange(date, 'starttime', e.target.value)}
                          placeholder="Start"
                        />
                        {requiresEndTime(formData.service) && (
                          <input
                            type="time"
                            value={selectedDatesWithTime[date].endtime}
                            onChange={(e) => handleDateTimeChange(date, 'endtime', e.target.value)}
                            placeholder="End"
                          />
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <button type="submit" className="btn-submit">Save Person</button>
      </form>
    </div>
  );
}
