import React, { useEffect, useState } from 'react';
import '../styles/AttendanceScreen.css';
import { getPayableHours, calculateAttendanceAmount } from '../utils/dynamic';
import { getMarkedWorkerIdsForDate, saveAttendanceRecord, updateWorkerSalaryInfo, getExtraSchedulesForDate, logPayment } from '../data/sqliteDb';
import SpecialScheduleScreen from './SpecialScheduleScreen';

const formatDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function formatDateShort(dateStr) {
  if (!dateStr) return '';
  let d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      d = new Date(dateStr + 'T00:00:00');
    } else {
      return String(dateStr);
    }
  }
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export default function AttendanceScreen({ persons, goBack }) {
  const [attendance, setAttendance] = useState({});
  const [markedPersonIds, setMarkedPersonIds] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => formatDateInputValue(new Date()));
  const [showExtraModal, setShowExtraModal] = useState(false);
  const [absentModalPerson, setAbsentModalPerson] = useState(null);
  const [lowTimeModal, setLowTimeModal] = useState(null);
  const [lowTimeCustomSalary, setLowTimeCustomSalary] = useState('');
  const [lowTimeShowCustomInput, setLowTimeShowCustomInput] = useState(false);
  const [extraSelectedIds, setExtraSelectedIds] = useState([]);
  const [showSpecialScreen, setShowSpecialScreen] = useState(false);
  const [specialSelectedPersons, setSpecialSelectedPersons] = useState([]);
  const [extraSchedules, setExtraSchedules] = useState({});
  // Newspapers selection removed — using simple attendance inputs

  const weekdayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const selectedDateObject = new Date(`${selectedDate}T00:00:00`);
  const selectedWeekday = weekdayNames[selectedDateObject.getDay()];
  const selectedDayNumber = String(selectedDateObject.getDate());
  const selectedDateKey = formatDateInputValue(selectedDateObject);

  useEffect(() => {
    let isMounted = true;

    const loadMarkedIds = async () => {
      try {
        const savedIds = await getMarkedWorkerIdsForDate(selectedDateKey);
        if (isMounted) {
          setMarkedPersonIds(savedIds);
        }
      } catch (error) {
        console.error('Failed to load marked attendance list:', error);
      }
    };

    const loadExtra = async () => {
      try {
        const rows = await getExtraSchedulesForDate(selectedDateKey);
        if (!isMounted) return;
        const map = {};
        (rows || []).forEach(r => {
          map[String(r.worker_id)] = r;
        });
        setExtraSchedules(map);
      } catch (err) {
        console.error('Failed to load extra schedules:', err);
      }
    };

    loadMarkedIds();
    loadExtra();

    return () => {
      isMounted = false;
    };
  }, [selectedDateKey]);

  let scheduledPersons = persons
    .filter((person) => {
      if (person.worktype === 'weekly' || person.worktype === 'hourly') {
        return person.daysWithTime && Object.prototype.hasOwnProperty.call(person.daysWithTime, selectedWeekday);
      }
      if (person.worktype === 'daily') {
        return true;
      }
      if (person.worktype === 'monthly' || person.worktype === 'monthlyDays') {
        return person.datesWithTime && Object.prototype.hasOwnProperty.call(person.datesWithTime, selectedDayNumber);
      }
      if (person.worktype === 'onceVisit') {
        return person.onceVisitDate === selectedDateKey;
      }
      return false;
    })
    .sort((a, b) => {
      const getStartTime = (person) => {
        if ((person.worktype === 'weekly' || person.worktype === 'hourly') && person.daysWithTime && person.daysWithTime[selectedWeekday]) {
          return person.daysWithTime[selectedWeekday].starttime || '00:00';
        }

        if (person.worktype === 'daily' && (person.starttime || person.endtime)) {
          return person.starttime || '00:00';
        }

        if ((person.worktype === 'monthly' || person.worktype === 'monthlyDays') && person.datesWithTime && person.datesWithTime[selectedDayNumber]) {
          return person.datesWithTime[selectedDayNumber].starttime || '00:00';
        }

        if (person.worktype === 'onceVisit' && person.onceVisitDate === selectedDateKey) {
          return person.onceVisitStartTime || '00:00';
        }

        return '00:00';
      };

      const timeA = getStartTime(a);
      const timeB = getStartTime(b);
      return timeA.localeCompare(timeB);

      
      
    });


  // Ensure workers who have an extra schedule for the selected date are included
  const extraScheduledPersons = Object.keys(extraSchedules)
    .map(id => persons.find(p => String(p.id) === String(id)))
    .filter(Boolean);

  // merge unique
  const mergedScheduled = [...scheduledPersons];
  extraScheduledPersons.forEach(p => {
    if (!mergedScheduled.find(m => String(m.id) === String(p.id))) mergedScheduled.push(p);
  });

  // re-sort merged list by start time
  mergedScheduled.sort((a, b) => {
    const getStartTime = (person) => {
      // prefer extra schedule times when present
      const extra = extraSchedules[String(person.id)];
      if (extra && (extra.start_time || extra.end_time)) {
        return extra.start_time || '00:00';
      }

      if (person.worktype === 'weekly' && person.daysWithTime && person.daysWithTime[selectedWeekday]) {
        return person.daysWithTime[selectedWeekday].starttime || '00:00';
      }

      if (person.worktype === 'daily' && (person.starttime || person.endtime)) {
        return person.starttime || '00:00';
      }

      if ((person.worktype === 'monthly' || person.worktype === 'monthlyDays') && person.datesWithTime && person.datesWithTime[selectedDayNumber]) {
        return person.datesWithTime[selectedDayNumber].starttime || '00:00';
      }

      if (person.worktype === 'onceVisit' && person.onceVisitDate === selectedDateKey) {
        return person.onceVisitStartTime || '00:00';
      }

      return '00:00';
    };

    const timeA = getStartTime(a);
    const timeB = getStartTime(b);
    return timeA.localeCompare(timeB);
  });

  // use mergedScheduled from now on by reassigning the earlier `scheduledPersons` variable
  scheduledPersons = mergedScheduled;

  







  const getPaperSelectionsForPerson = (person, paperValue) => {
    if (Array.isArray(paperValue)) {
      return paperValue;
    }

    if (Array.isArray(person?.paperSelections) && person.paperSelections.length) {
      return person.paperSelections;
    }

    if (typeof paperValue === 'string' && paperValue.trim()) {
      const trimmed = paperValue.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            return parsed;
          }
        } catch (error) {
          // ignore and fall back
        }
      }

      const names = trimmed.split(',').map((name) => name.trim()).filter(Boolean);
      if (names.length) {
        const totalPrice = Number(person?.paperPrice || 0);
        const perPaperPrice = names.length > 0 ? totalPrice / names.length : 0;
        return names.map((name) => ({ name, price: Number(perPaperPrice.toFixed(2)) }));
      }
    }

    if (typeof person?.paperName === 'string' && person.paperName.trim()) {
      const names = person.paperName.split(',').map((name) => name.trim()).filter(Boolean);
      const totalPrice = Number(person?.paperPrice || 0);
      const perPaperPrice = names.length > 0 ? totalPrice / names.length : 0;
      return names.map((name) => ({ name, price: Number(perPaperPrice.toFixed(2)) }));
    }

    return [];
  };

  const handlePaperToggle = (personId, paper) => {
    setAttendance(prev => {
      const current = prev[personId] || { status: 'absent', start: '', end: '', quantity: '', paperSelections: [] };
      const currentPapers = Array.isArray(current.paperSelections) ? current.paperSelections : [];
      const exists = currentPapers.some((item) => item.name === paper.name);
      const nextPapers = exists
        ? currentPapers.filter((item) => item.name !== paper.name)
        : [...currentPapers, paper];

      return {
        ...prev,
        [personId]: {
          ...current,
          paperSelections: nextPapers
        }
      };
    });
  };

  const handleAddCustomPaper = (personId, name, price) => {
    const trimmedName = (name || '').trim();
    if (!trimmedName) {
      alert('Please enter a newspaper name');
      return;
    }
    
    const parsedPrice = Number(price || 0);
    if (parsedPrice <= 0) {
      alert('Please enter a valid price');
      return;
    }

    setAttendance(prev => {
      const current = prev[personId] || { status: 'absent', start: '', end: '', quantity: '', paperSelections: [] };
      const currentPapers = Array.isArray(current.paperSelections) ? current.paperSelections : [];
      const exists = currentPapers.some((item) => item.name.toLowerCase() === trimmedName.toLowerCase());
      
      if (exists) {
        alert('This newspaper is already added');
        return prev;
      }

      const newPaper = { name: trimmedName, price: parsedPrice };
      const nextPapers = [...currentPapers, newPaper];  // Add AND select immediately

      return {
        ...prev,
        [personId]: {
          ...current,
          paperSelections: nextPapers,
          customPaperName: '',
          customPaperPrice: ''
        }
      };
    });
  };

  // Initialize attendance for scheduled persons (default absent) and clear any prior date-specific inputs
  useEffect(() => {
    const next = {};
    scheduledPersons.forEach(p => {
      const extra = extraSchedules[String(p.id)];
      const scheduleTimes = getScheduledTimesForPerson(p);
      // parse mode from extra.notes if present (format: mode=xyz;...)
      const extraMode = extra && extra.notes ? (String(extra.notes).split(';')[0].split('=')[1] || null) : null;

      next[p.id] = {
        status: 'absent',
        start: extra ? (extra.start_time || '') : (scheduleTimes?.start || ''),
        end: extra ? (extra.end_time || '') : (scheduleTimes?.end || ''),
        quantity: '',
        pricePerQuantity: p.pricePerQuantity || p.price_per_quantity || '',
        pricePerHour: p.pricePerHour || p.price_per_hour || '',
        paperSelections: [],  // START EMPTY - user must SELECT which papers to add
        isExtra: extra ? 1 : 0,
        extraScheduleId: extra ? extra.id : null,
        extraPerHour: extra ? Number(extra.per_hour || 0) : null,
        extraAmount: extra ? (extra.calculated_amount != null ? Number(extra.calculated_amount) : null) : null,
        extraMode: extraMode,
        customPaperName: '',
        customPaperPrice: ''
      };
    });
    setAttendance(next);
  }, [persons, selectedDateKey, selectedWeekday, selectedDayNumber, extraSchedules]);

  const handleTimeChange = (personId, field, value) => {
    setAttendance(prev => {
      const current = prev[personId] || {};
      const updated = {
        ...current,
        [field]: value
      };

      // If this is an extra schedule entry, recompute extraAmount based on the schedule mode
      try {
        if (Number(updated.isExtra || 0) === 1) {
          if (updated.extraMode === 'hour') {
            const perHour = Number(updated.extraPerHour || 0);
            const hours = getDurationHours(updated.start, updated.end);
            if (perHour && hours > 0) {
              updated.extraAmount = Number((perHour * hours).toFixed(2));
            } else {
              updated.extraAmount = 0;
            }
          } else if (updated.extraMode === 'kg') {
            const perKg = Number(updated.extraPerHour || 0);
            const quantity = Number(updated.quantity || 0);
            if (perKg && quantity > 0) {
              updated.extraAmount = Number((perKg * quantity).toFixed(2));
            } else {
              updated.extraAmount = 0;
            }
          }
        }
      } catch (e) {
        // ignore calculation errors
      }

      return {
        ...prev,
        [personId]: updated
      };
    });
  };

  const handleExtraAmountChange = (personId, value) => {
    setAttendance(prev => ({
      ...prev,
      [personId]: {
        ...(prev[personId] || {}),
        extraAmount: value === '' ? '' : Number(value)
      }
    }));
  };

  // Removed paper expand/select helpers

  const getCurrentTime = () => {
    return new Date().toTimeString().slice(0, 5);
  };

  const getServiceKind = (person) => {
    const service = String(person?.service || '').toLowerCase();
    if (service.includes('newspap') || service.includes('newspaper')) return 'newspaper';
    if (service.includes('milk')) return 'milk';
    return 'hourly';
  };

  const isSunday = (dateKey) => {
    if (!dateKey) return false;
    const date = new Date(`${dateKey}T00:00:00`);
    return date.getDay() === 0;
  };

  const getHourlyRateForDate = (person, dateKey) => {
    const service = (person.service || '').toLowerCase();
    const baseRate = Number(person.pricePerHour || 500);
    if (getServiceKind(person) === 'hourly' && isSunday(dateKey)) {
      return 2000;
    }
    return baseRate;
  };

  const requiresAttendanceEndTime = (person) => {
    return getServiceKind(person) === 'hourly';
  };

  const handlesStartOnlyAttendance = (person) => {
    const service = (person.service || '').toLowerCase();
    return service.includes('milk') || service.includes('milkman');
  };

  const getScheduledTimesForPerson = (person) => {
    const daySchedule = person?.daysWithTime?.[selectedWeekday];
    if (daySchedule?.starttime || daySchedule?.endtime) {
      return {
        start: daySchedule.starttime || '',
        end: daySchedule.endtime || ''
      };
    }

    if (person?.worktype === 'daily' && (person?.starttime || person?.endtime)) {
      return {
        start: person.starttime || '',
        end: person.endtime || ''
      };
    }

    const monthlySchedule = person?.datesWithTime?.[selectedDayNumber];
    if (monthlySchedule?.starttime || monthlySchedule?.endtime) {
      return {
        start: monthlySchedule.starttime || '',
        end: monthlySchedule.endtime || ''
      };
    }

    if (person?.worktype === 'onceVisit' && person?.onceVisitDate === selectedDateKey) {
      return {
        start: person.onceVisitStartTime || '',
        end: person.onceVisitEndTime || ''
      };
    }

    return null;
  };

  const handleAutoFillOnTime = (personId, person) => {
    const scheduledTimes = getScheduledTimesForPerson(person);
    if (!scheduledTimes) {
      alert(`${person.name}: No saved time found for this date.`);
      return;
    }

    setAttendance(prev => ({
      ...prev,
      [personId]: {
        ...(prev[personId] || { status: 'absent', start: '', end: '', quantity: '' }),
        start: scheduledTimes.start,
        end: requiresAttendanceEndTime(person) ? scheduledTimes.end : ''
      }
    }));
  };

  const getRateLabel = (person) => {
    const service = (person.service || '').toLowerCase();
    if (usesMonthlyFixedSalary(person)) {
      const rate = getFixedSalaryHourlyRate(person, selectedDateKey);
      return rate > 0 ? `Rate: PKR ${rate.toFixed(2)}/hr (Fixed Salary)` : 'Rate: Fixed Salary';
    }
    if (service.includes('newspap') || service.includes('newspaper')) {
      const price = person.paperPrice ? Number(person.paperPrice) : 10;
      return `Rate: PKR ${price}`;
    }
    if (getServiceKind(person) === 'milk') {
      return `Rate: PKR ${Number(person.pricePerQuantity || 200)}/L`;
    }
    if (person.worktype === 'onceVisit' && (person.onceVisitMode || 'hour') === 'without') {
      const amount = Number(person.pricePerQuantity || person.price_per_quantity || 0);
      return amount > 0 ? `Rate: PKR ${amount.toFixed(2)}` : 'Rate: Not set';
    }
    if (getServiceKind(person) === 'hourly') {
      const rate = getHourlyRateForDate(person, selectedDateKey);
      return isSunday(selectedDateKey)
        ? `Rate: PKR ${rate}/hr (Sunday Overtime)`
        : `Rate: PKR ${rate}/hr`;
    }
    if (person.pricePerHour) {
      return `Rate: PKR ${person.pricePerHour}/hr`;
    }
    if (person.pricePerQuantity) {
      if (service.includes('liter') || service.includes('litre')) return `Rate: PKR ${person.pricePerQuantity}/L`;
      return `Rate: PKR ${person.pricePerQuantity}/unit`;
    }
    return 'Rate: Not set';
  };

  const getQuantityLabel = (person) => {
    const service = (person.service || '').toLowerCase();
    if (service.includes('milk')) return 'Milk Qty (L)';
    if (service.includes('kg') || service.includes('kilo')) return 'Quantity (Kg)';
    if (service.includes('liter') || service.includes('litre')) return 'Volume (L)';
    return 'Quantity';
  };

  const parseTimeValue = (timeStr) => {
    if (!timeStr) return null;
    const normalized = timeStr.trim();
    const match24 = normalized.match(/^([0-2]?\d):([0-5]\d)$/);
    if (match24) {
      return { hours: Number(match24[1]), minutes: Number(match24[2]) };
    }
    const match12 = normalized.match(/^([0-1]?\d):([0-5]\d)\s*(AM|PM)$/i);
    if (match12) {
      let hours = Number(match12[1]);
      const minutes = Number(match12[2]);
      const period = match12[3].toUpperCase();
      if (hours === 12) {
        hours = period === 'AM' ? 0 : 12;
      } else if (period === 'PM') {
        hours += 12;
      }
      return { hours, minutes };
    }
    return null;
  };

  const getDurationHours = (start, end) => {
    const startTime = parseTimeValue(start);
    const endTime = parseTimeValue(end);
    if (!startTime || !endTime) return 0;

    const startTotal = startTime.hours * 60 + startTime.minutes;
    let endTotal = endTime.hours * 60 + endTime.minutes;

    if (endTotal <= startTotal) {
      endTotal += 24 * 60; // treat later next-day end time as overnight shift
    }

    const diff = endTotal - startTotal;
    return diff > 0 ? diff / 60 : 0;
  };

  const getExpectedMonthlyHours = (person, dateKey) => {
    if (person.worktype !== 'weekly' && person.worktype !== 'monthly' && person.worktype !== 'monthlyDays') {
      return 0;
    }

    const [yearText, monthText] = String(dateKey || '').split('-');
    const year = Number(yearText);
    const month = Number(monthText) - 1;

    if (!Number.isFinite(year) || !Number.isFinite(month)) {
      return 0;
    }

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let totalHours = 0;

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day);
      const weekdayName = weekdayNames[date.getDay()];
      const weekdaySchedule = person?.daysWithTime?.[weekdayName];
      const monthlySchedule = person?.datesWithTime?.[day];

      if ((person.worktype === 'weekly' || person.worktype === 'monthlyDays') && weekdaySchedule) {
        totalHours += getDurationHours(weekdaySchedule.starttime, weekdaySchedule.endtime);
      }

      if ((person.worktype === 'monthly' || person.worktype === 'monthlyDays') && monthlySchedule) {
        totalHours += getDurationHours(monthlySchedule.starttime, monthlySchedule.endtime);
      }
    }

    return totalHours;
  };

  const getFixedSalaryHourlyRate = (person, dateKey) => {
    const fixedSalary = Number(person.fixedSalary || 0);
    const expectedHours = getExpectedMonthlyHours(person, dateKey);

    if (!fixedSalary) {
      return 0;
    }

    if (expectedHours <= 0) {
      return fixedSalary;
    }

    return fixedSalary / expectedHours;
  };

  const usesMonthlyFixedSalary = (person) => {
    return Number(person.fixedSalary || 0) > 0 && (person.worktype === 'weekly' || person.worktype === 'monthly' || person.worktype === 'monthlyDays');
  };

  const calculateRecordAmount = (person, record) => {
    if (!record || record.status !== 'present') return 0;
    const customAmount = Number(record?.customDayAmount ?? record?.custom_day_amount ?? record?.custom_amount ?? 0);
    if (customAmount > 0) return customAmount;
    if (usesMonthlyFixedSalary(person) && record.start && record.end) {
      const actualHours = getDurationHours(record.start, record.end);
      const scheduledHours = getScheduledTimesForPerson(person)
        ? getDurationHours(getScheduledTimesForPerson(person).start, getScheduledTimesForPerson(person).end)
        : 0;
      const payableHours = getPayableHours(actualHours, scheduledHours);
      const rate = getFixedSalaryHourlyRate(person, record.attendanceDate || selectedDateKey);
      return payableHours > 0 ? payableHours * rate : 0;
    }

    const svcKind = getServiceKind(person);
    if (person.worktype === 'onceVisit' && (person.onceVisitMode || 'hour') === 'without') {
      const amount = Number(record?.pricePerQuantity ?? person?.pricePerQuantity ?? person?.price_per_quantity ?? 0);
      return Number.isFinite(amount) && amount > 0 ? amount : 0;
    }

    if (svcKind === 'newspaper') {
      // Use selected papers from record (array of {name, price})
      let paperData = record?.paper;
      if (paperData && typeof paperData === 'string') {
        try {
          paperData = JSON.parse(paperData);
        } catch (e) {
          paperData = null;
        }
      }
      if (paperData && Array.isArray(paperData) && paperData.length > 0) {
        return paperData.reduce((sum, item) => sum + Number(item.price || 0), 0);
      }
      // Fallback: calculate from person's configured papers if paper data not available
      return person.paperPrice ? Number(person.paperPrice) : 0;
    }

    if (svcKind === 'hourly') {
      const overrideHourlyRate = record.pricePerHour != null && record.pricePerHour !== '' ? Number(record.pricePerHour) : null;
      if ((person.pricePerHour || overrideHourlyRate) && record.start && record.end) {
        const actualHours = getDurationHours(record.start, record.end);
        const scheduledHours = getScheduledTimesForPerson(person)
          ? getDurationHours(getScheduledTimesForPerson(person).start, getScheduledTimesForPerson(person).end)
          : 0;
        const payableHours = getPayableHours(actualHours, scheduledHours);
        const rate = overrideHourlyRate || getHourlyRateForDate(person, record.attendanceDate || selectedDateKey);
        return payableHours > 0 ? payableHours * rate : 0;
      }
      return 0;
    }

    return calculateAttendanceAmount(person, record);
  };

  const formatDurationValue = (start, end) => {
    const hours = getDurationHours(start, end);
    const minutes = Math.round(hours * 60);
    if (minutes > 0 && minutes < 60) {
      return `${minutes} minutes`;
    }
    return `${hours.toFixed(2)} hours`;
  };

  const getDurationLabel = (person, attendanceRecord) => {
    if (!person.pricePerHour || !attendanceRecord?.start || !attendanceRecord?.end) {
      return '';
    }
    return formatDurationValue(attendanceRecord.start, attendanceRecord.end);
  };

  const handleStatusChange = (personId, status) => {
    setAttendance(prev => {
      const current = prev[personId] || { status: 'absent', start: '', end: '', quantity: '', absentPaymentStatus: 'unpaid' };
      return {
        ...prev,
        [personId]: {
          ...current,
          status,
          ...(status === 'absent' ? { start: '', end: '', quantity: '' } : {}),
          absentPaymentStatus: current.absentPaymentStatus || 'unpaid'
        }
      };
    });
  };

  const isLowTimeAttendance = (person, record) => {
    if (!record || record.status !== 'present' || !record.start || !record.end) return false;
    const actualHours = getDurationHours(record.start, record.end);
    const scheduledTimes = getScheduledTimesForPerson(person);
    if (!scheduledTimes || !scheduledTimes.start || !scheduledTimes.end) return false;
    const scheduledHours = getDurationHours(scheduledTimes.start, scheduledTimes.end);
    if (scheduledHours <= 0) return false;
    return actualHours <= scheduledHours / 2;

  };

  const openLowTimeModal = (personId) => {
    setLowTimeCustomSalary('');
    setLowTimeShowCustomInput(false);
    setLowTimeModal(personId);
  };

  const closeLowTimeModal = () => {
    setLowTimeModal(null);
    setLowTimeCustomSalary('');
    setLowTimeShowCustomInput(false);
  };

  const handleLowTimeChoice = async (personId, choice, customValue) => {
    closeLowTimeModal();
    const person = persons.find(p => String(p.id) === String(personId));
    if (!person) {
      return;
    }
    const current = attendance[personId] || { status: 'absent', start: '', end: '', quantity: '', pricePerQuantity: undefined, pricePerHour: undefined, paperSelections: [], absentPaymentStatus: 'unpaid' };

    if (choice === 'absent') {
      await handleMarkPersonAttendance(person, {
        ...current,
        status: 'absent',
        start: '',
        end: '',
        quantity: '',
        absentPaymentStatus: current.absentPaymentStatus || 'unpaid',
        confirmLowTime: true
      });
      return;
    }

    const override = {
      ...current,
      status: 'present',
      confirmLowTime: true
    };

    if (choice === 'present_custom') {
      override.customDayAmount = (customValue != null && customValue !== '') ? Number(customValue) : undefined;
    }

    await handleMarkPersonAttendance(person, override);
  };

  const openAbsentModal = (personId) => {
    const hasSpecialSchedule = Boolean(extraSchedules[String(personId)]);
    if (hasSpecialSchedule) {
      setAttendance((prev) => {
        const current = prev[personId] || { status: 'absent', start: '', end: '', quantity: '', absentPaymentStatus: 'unpaid' };
        return {
          ...prev,
          [personId]: {
            ...current,
            status: 'absent',
            start: '',
            end: '',
            quantity: '',
            absentPaymentStatus: current.absentPaymentStatus || 'unpaid'
          }
        };
      });
      return;
    }
    setAbsentModalPerson(personId);
  };

  const closeAbsentModal = () => {
    setAbsentModalPerson(null);
  };

  const setAbsentPaymentStatus = (personId, paymentStatus) => {
    setAttendance(prev => {
      const current = prev[personId] || { status: 'absent', start: '', end: '', quantity: '', absentPaymentStatus: 'unpaid' };
      return {
        ...prev,
        [personId]: {
          ...current,
          status: 'absent',
          start: '',
          end: '',
          quantity: '',
          absentPaymentStatus: paymentStatus
        }
      };
    });
    closeAbsentModal();
  };

  const handleEndClick = (personId) => {
    const a = attendance[personId];
    if (a && a.end) {
      return;
    }
    handleTimeChange(personId, 'end', getCurrentTime());
  };

  const handleMarkPersonAttendance = async (person, overrideAttendance = null) => {
    const a = overrideAttendance || attendance[person.id] || { status: 'absent', start: '', end: '', quantity: '' };
    const svc = (person.service || '').toLowerCase();
    const needsStartOnly = svc.includes('milk') || svc.includes('milkman') || svc.includes('newspap') || svc.includes('newspaper');
    let requiresTime = !(svc.includes('newspap') || svc.includes('newspaper') || needsStartOnly);
    if (person.worktype === 'onceVisit' && (person.onceVisitMode || 'hour') === 'without') {
      requiresTime = false;
    }

    if (a.status === 'present') {
      if (needsStartOnly && !a.start) {
        alert(`${person.name}: Please set Start time`);
        return;
      }
      if (requiresTime && (!a.start || !a.end)) {
        alert(`${person.name}: Please set both Start and End time`);
        return;
      }
    }

    const paperPayload = (person.service || '').toLowerCase().includes('newspap') || (person.service || '').toLowerCase().includes('newspaper')
      ? (Array.isArray(a.paperSelections) ? a.paperSelections : [])
      : null;

    const record = {
      personId: person.id,
      name: person.name,
      date: selectedDateObject.toLocaleDateString(),
      attendanceDate: selectedDateKey,
      status: a.status || 'absent',
      start: a.start || '',
      end: a.end || '',
      quantity: a.quantity || '',
      pricePerQuantity: a.pricePerQuantity != null && a.pricePerQuantity !== '' ? Number(a.pricePerQuantity) : undefined,
      pricePerHour: a.pricePerHour != null && a.pricePerHour !== '' ? Number(a.pricePerHour) : undefined,
      customDayAmount: a.customDayAmount != null && a.customDayAmount !== '' ? Number(a.customDayAmount) : undefined,
      paperSelections: paperPayload
    };

    if (a.status === 'present' && !a.confirmLowTime && isLowTimeAttendance(person, record)) {
      setLowTimeCustomSalary('');
      setLowTimeModal(person.id);
      return;
    }

    if (getServiceKind(person) === 'milk' && a.status === 'present' && (!a.quantity || Number(a.quantity) <= 0)) {
      alert(`${person.name}: Please enter a valid quantity to calculate salary`);
      return;
    }

    try {
      await saveAttendanceRecord({
        workerId: person.id,
        attendanceDate: selectedDateKey,
        status: record.status,
        timeIn: record.start,
        timeOut: record.end,
        quantity: a.quantity != null && a.quantity !== '' ? Number(a.quantity) : null,
        pricePerQuantity: a.pricePerQuantity != null && a.pricePerQuantity !== '' ? Number(a.pricePerQuantity) : null,
        pricePerHour: a.pricePerHour != null && a.pricePerHour !== '' ? Number(a.pricePerHour) : null,
        paper: record.paperSelections,
        isExtra: Number(a.isExtra || 0),
        extraScheduleId: a.extraScheduleId || null,
        extraAmount: a.extraAmount != null && a.extraAmount !== '' ? Number(a.extraAmount) : null,
        extraPerHour: a.extraPerHour != null && a.extraPerHour !== '' ? Number(a.extraPerHour) : null,
        customDayAmount: a.customDayAmount != null && a.customDayAmount !== '' ? Number(a.customDayAmount) : null,
        absentPaymentStatus: a.absentPaymentStatus || 'unpaid'
      });

      if (record.status === 'present') {
        if (Number(a.isExtra || 0) !== 1) {
          const amountDue = calculateRecordAmount(person, record);
          const creditAvailable = Number(person.salaryCredit || 0);

          if (amountDue > 0 && creditAvailable > 0) {
            const creditUsed = Math.min(amountDue, creditAvailable);
            const newCredit = creditAvailable - creditUsed;
            const currentPaid = Number(person.paidSalary || 0);
            const newPaidSalary = currentPaid + creditUsed;

            await updateWorkerSalaryInfo(person.id, {
              paidSalary: newPaidSalary,
              salaryCredit: newCredit
            });
          }
        }
        // If this was an extra-present record, apply extra amount to outstanding loan first
        if (Number(a.isExtra || 0) === 1) {
          try {
            const extraAmt = Number(a.extraAmount || 0);
            const loanBal = Number(person.loanBalance || 0);
            if (extraAmt > 0 && loanBal > 0) {
              const applied = Math.min(extraAmt, loanBal);
              const newLoan = loanBal - applied;
              await updateWorkerSalaryInfo(person.id, { loanBalance: newLoan });
              await logPayment(person.id, applied, 'loan', 'Extra applied to loan');
              // optional UI feedback
              // eslint-disable-next-line no-alert
              alert(`${person.name}: PKR ${applied} of extra applied to loan.`);
            }
          } catch (e) {
            console.error('Failed to apply extra to loan:', e);
          }
        }
      }

      console.log('Person Attendance Marked:', record);

      setMarkedPersonIds(prev => {
        const id = String(person.id);
        if (prev.includes(id)) return prev;
        return [...prev, id];
      });
    } catch (error) {
      console.error('Failed to save attendance:', error);
      alert('Failed to save attendance in database');
    }
  };

  const visiblePersons = scheduledPersons.filter(p => !markedPersonIds.includes(String(p.id)));

  return (
    <div className="screen">
      <button className="btn-secondary" onClick={goBack}>← Back</button>

      <div className="attendance-header">
        <h2>Attendance</h2>
        <div className="attendance-date-picker">
          <label htmlFor="attendance-date" className="date-picker-label">Select Date</label>
          <input
            id="attendance-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="date-picker-input"
          />
        </div>
        <p className="attendance-date">{formatDateShort(selectedDateKey)}</p>
        <button
          type="button"
          className="extra-schedule-btn"
          onClick={() => setShowExtraModal(true)}
        >
         Half Time
        </button>
      </div>

      {/* Extra Schedule Selection Modal */}
      {showExtraModal && (
        <div className="modal-overlay" onClick={() => setShowExtraModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Select Workers from list</h3>
            <div className="modal-list">
              {persons.map((p) => {
                const idStr = String(p.id);
                const checked = extraSelectedIds.includes(idStr);
                return (
                  <label key={p.id} className="modal-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setExtraSelectedIds(prev => (
                          prev.includes(idStr) ? prev.filter(x => x !== idStr) : [...prev, idStr]
                        ));
                      }}
                    />
                    <span>{p.name}</span>
                  </label>
                );
              })}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-small"
                onClick={() => {
                  const selected = persons.filter(p => extraSelectedIds.includes(String(p.id)));
                  setSpecialSelectedPersons(selected);
                  setShowExtraModal(false);
                  setShowSpecialScreen(true);
                }}
              >
                 WORKERS  with addence more
              </button>
              <button type="button" className="btn-small" onClick={() => setShowExtraModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Special Schedule full screen */}
      {showSpecialScreen && (
        <SpecialScheduleScreen
          persons={specialSelectedPersons}
          onClose={() => setShowSpecialScreen(false)}
          onScheduleSaved={(saved) => {
            // merge saved schedule into extraSchedules so UI updates immediately
            setExtraSchedules(prev => ({ ...prev, [String(saved.workerId)]: {
              id: saved.id,
              worker_id: saved.workerId,
              attendance_date: saved.attendanceDate,
              start_time: saved.startTime,
              end_time: saved.endTime,
              per_hour: saved.perHour,
              calculated_amount: saved.extraAmount,
              notes: saved.mode ? `mode=${saved.mode}${saved.mode === 'kg' && saved.quantity != null ? `;qty=${saved.quantity}` : ''}` : ''
            } }));
          }}
        />
      )}

      {absentModalPerson && (
        <div className="modal-overlay" onClick={closeAbsentModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Mark absence as paid or unpaid</h3>
            <p style={{ marginBottom: 16 }}>
              {persons.find((p) => p.id === absentModalPerson)?.name || 'Worker'}
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-small" onClick={() => setAbsentPaymentStatus(absentModalPerson, 'paid')}>
                Paid
              </button>
              <button type="button" className="btn-small" onClick={() => setAbsentPaymentStatus(absentModalPerson, 'unpaid')}>
                Unpaid
              </button>
              <button type="button" className="btn-small" onClick={closeAbsentModal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {visiblePersons.length === 0 ? (
        <div className="empty-state">
          <p>All attendance marked for today.</p>
          <p>No pending members left.</p>
        </div>
      ) : (
        <>
          <div className="attendance-list">
            {visiblePersons.map((person) => {
              const a = attendance[person.id] || { status: 'absent', start: '', end: '' };
              const isMarked = markedPersonIds.includes(String(person.id));
              const displayedPaperSelections = Array.isArray(a.paperSelections) && a.paperSelections.length > 0
                ? a.paperSelections
                : getPaperSelectionsForPerson(person, person.paperSelections || person.paperName);
              return (
                <div key={person.id} className="attendance-card">
                  <div className="person-info">
                    <h3>{person.name}</h3>
                    <p className="person-service">{person.service || 'N/A'}</p>
                  </div>

                  <div className="attendance-flow">
                    <p className="default-status">Default: Absent</p>

                    <div className="attendance-status">
                      <div className="attendance-status-select">
                        <label className={`radio-option ${a.status === 'present' ? 'active' : ''}`}>
                          <input
                            type="radio"
                            name={`attendance-status-${person.id}`}
                            value="present"
                            checked={a.status === 'present'}
                            onChange={() => handleStatusChange(person.id, 'present')}
                          />
                          Present
                        </label>
                        <label className={`radio-option ${a.status === 'absent' ? 'active' : ''}`}>
                          <input
                            type="radio"
                            name={`attendance-status-${person.id}`}
                            value="absent"
                            checked={a.status === 'absent'}
                            onChange={() => openAbsentModal(person.id)}
                          />
                          Absent
                        </label>
                      </div>

                      {a.status === 'present' ? (
                        (() => {
                          const svc = (person.service || '').toLowerCase();
                          if (svc.includes('newspap') || svc.includes('newspaper')) {
                            return (
                              <>
                                <div className="status-display">
                                  <span className="status-label">Start:</span>
                                  <input
                                    type="time"
                                    value={a.start}
                                    onChange={(e) => handleTimeChange(person.id, 'start', e.target.value)}
                                    className="time-edit"
                                  />
                                </div>

                                <div className="status-display" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                                  <span className="status-label">Newspapers (Select which to add):</span>
                                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                                    {getPaperSelectionsForPerson(person, person.paperSelections || person.paperName).map((paper) => (
                                      <label key={paper.name} className="worktype-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <input
                                          type="checkbox"
                                          checked={Array.isArray(a.paperSelections) && a.paperSelections.some((item) => item.name === paper.name)}
                                          onChange={() => handlePaperToggle(person.id, paper)}
                                        />
                                        <span>{paper.name} (PKR {paper.price})</span>
                                      </label>
                                    ))}
                                  </div>
                                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                                    <input
                                      type="text"
                                      placeholder="New newspaper"
                                      value={a.customPaperName || ''}
                                      onChange={(e) => handleTimeChange(person.id, 'customPaperName', e.target.value)}
                                      className="time-edit"
                                      style={{ minWidth: 140 }}
                                    />
                                    <input
                                      type="number"
                                      placeholder="Price"
                                      min="0"
                                      step="0.01"
                                      value={a.customPaperPrice || ''}
                                      onChange={(e) => handleTimeChange(person.id, 'customPaperPrice', e.target.value)}
                                      className="time-edit"
                                      style={{ width: 90 }}
                                    />
                                    <button
                                      type="button"
                                      className="btn-small"
                                      onClick={() => handleAddCustomPaper(person.id, a.customPaperName, a.customPaperPrice)}
                                    >
                                      Add New
                                    </button>
                                  </div>
                                  {a.paperSelections && a.paperSelections.length > 0 && (
                                    <div style={{ marginTop: 8, padding: 8, backgroundColor: '#e8f5e9', borderRadius: 4 }}>
                                      <span style={{ fontWeight: 'bold', color: '#2e7d32' }}>
                                        Total: PKR {a.paperSelections.reduce((sum, p) => sum + Number(p.price || 0), 0).toFixed(2)}
                                      </span>
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    className="btn-on-time"
                                    onClick={() => handleAutoFillOnTime(person.id, person)}
                                  >
                                    On Time
                                  </button>

                                  <div className="status-display">
                                    <span className="status-label">{getRateLabel(person)}</span>
                                  </div>
                                </div>
                              </>
                            );
                          }

                          if (svc.includes('milk') || svc.includes('milkman')) {
                            const ratePerQuantity = Number(a.pricePerQuantity || person.pricePerQuantity || person.price_per_quantity || 200);
                            const quantity = Number(a.quantity || 0);
                            const totalAmount = ratePerQuantity * quantity;
                            
                            return (
                              <>
                                <div className="status-display">
                                  <span className="status-label">Start:</span>
                                  <input
                                    type="time"
                                    value={a.start}
                                    onChange={(e) => handleTimeChange(person.id, 'start', e.target.value)}
                                    className="time-edit"
                                  />
                                </div>

                                <button
                                  type="button"
                                  className="btn-on-time"
                                  onClick={() => handleAutoFillOnTime(person.id, person)}
                                >
                                  On Time
                                </button>

                                <div className="status-display">
                                  <span className="status-label">Rate per Liter:</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={a.pricePerQuantity || ''}
                                    onChange={(e) => handleTimeChange(person.id, 'pricePerQuantity', e.target.value)}
                                    className="time-edit"
                                    placeholder={`Default ${String(person.pricePerQuantity || person.price_per_quantity || 200)}`}
                                  />
                                </div>

                                <div className="status-display">
                                  <span className="status-label">{getQuantityLabel(person)}:</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={a.quantity || ''}
                                    onChange={(e) => handleTimeChange(person.id, 'quantity', e.target.value)}
                                    className="time-edit"
                                    placeholder="Qty (L)"
                                  />
                                </div>

                                {quantity > 0 && (
                                  <div className="status-display" style={{ backgroundColor: '#f0f8ff', padding: '8px', borderRadius: '4px' }}>
                                    <span className="status-label" style={{ fontWeight: 'bold' }}>
                                      Calculation: {ratePerQuantity.toFixed(2)} × {quantity.toFixed(2)} = <span style={{ color: '#2ecc71' }}>PKR {totalAmount.toFixed(2)}</span>
                                    </span>
                                  </div>
                                )}
                              </>
                            );
                          }

                          if (person.worktype === 'onceVisit' && (person.onceVisitMode || 'hour') === 'without') {
                            return (
                              <>
                                <div className="status-display">
                                  <span className="status-label">Start:</span>
                                  <input
                                    type="time"
                                    value={a.start}
                                    onChange={(e) => handleTimeChange(person.id, 'start', e.target.value)}
                                    className="time-edit"
                                  />
                                </div>

                                <div className="status-display">
                                  <span className="status-label">End:</span>
                                  <input
                                    type="time"
                                    value={a.end}
                                    onChange={(e) => handleTimeChange(person.id, 'end', e.target.value)}
                                    className="time-edit"
                                  />
                                </div>

                                <button
                                  type="button"
                                  className="btn-on-time"
                                  onClick={() => handleAutoFillOnTime(person.id, person)}
                                >
                                  On Time
                                </button>

                                <div className="status-display">
                                  <span className="status-label">Amount:</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={a.pricePerQuantity != null && a.pricePerQuantity !== '' ? a.pricePerQuantity : ''}
                                    onChange={(e) => handleTimeChange(person.id, 'pricePerQuantity', e.target.value)}
                                    className="time-edit"
                                    placeholder={`Default ${String(person.pricePerQuantity || person.price_per_quantity || 0)}`}
                                  />
                                </div>

                                <div className="status-display">
                                  <span className="status-label">Calculation:</span>
                                  <span>PKR {Number(a.pricePerQuantity != null && a.pricePerQuantity !== '' ? a.pricePerQuantity : person.pricePerQuantity || person.price_per_quantity || 0).toFixed(2)}</span>
                                </div>
                              </>
                            );
                          }

                          // Cleaner/Aya and default workers — show start/end + rate
                          return (
                            <>
                              <div className="status-display">
                                <span className="status-label">Start:</span>
                                <input
                                  type="time"
                                  value={a.start}
                                  onChange={(e) => handleTimeChange(person.id, 'start', e.target.value)}
                                  className="time-edit"
                                />
                              </div>

                              <div className="status-display">
                                <span className="status-label">End:</span>
                                <input
                                  type="time"
                                  value={a.end}
                                  onChange={(e) => handleTimeChange(person.id, 'end', e.target.value)}
                                  className="time-edit"
                                />
                              </div>

                              {(svc.includes('cleaner') || svc.includes('sweeper') || svc.includes('aya') || svc.includes('milk') || svc.includes('physiotherapist') || svc.includes('tutor') || svc.includes('tut') || svc.includes('qari')) && (
                                <button
                                  type="button"
                                  className="btn-on-time"
                                  onClick={() => handleAutoFillOnTime(person.id, person)}
                                >
                                  On Time
                                </button>
                              )}

                              {!a.isExtra && (
                                <>
                                  <div className="status-display">
                                    <span className="status-label">Hourly Rate:</span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={a.pricePerHour || ''}
                                      onChange={(e) => handleTimeChange(person.id, 'pricePerHour', e.target.value)}
                                      className="time-edit"
                                      placeholder={`Default ${String(person.pricePerHour || person.price_per_hour || '')}`}
                                    />
                                  </div>

                                  {person.pricePerHour && a.start && a.end && (
                                    <div className="status-display">
                                      <span className="status-label">{getDurationLabel(person, a)}</span>
                                    </div>
                                  )}
                                </>
                              )}

                              {!a.end && (
                                <button
                                  className="btn-end"
                                  onClick={() => handleEndClick(person.id)}
                                >
                                  End
                                </button>
                              )}
                            </>
                          );
                        })()
                      ) : (
                        <div className="absent-note">
                          Absent selected. {a.absentPaymentStatus ? `Status: ${a.absentPaymentStatus}` : 'Choose paid or unpaid.'} Tap to save absent attendance.
                        </div>
                      )}
                    </div>

                    {a.isExtra ? (
                      <>
                        {a.extraMode === 'hour' && (
                          <>
                            <div className="status-display">
                              <span className="status-label">Per Hour:</span>
                              <span>PKR {Number(a.extraPerHour || 0).toFixed(2)}</span>
                            </div>
                            <div className="status-display">
                              <span className="status-label">Duration:</span>
                              <span>{formatDurationValue(a.start, a.end)}</span>
                            </div>
                          </>
                        )}
                        {a.extraMode === 'kg' && (
                          <>
                            <div className="status-display">
                              <span className="status-label">Per Kg:</span>
                              <span>PKR {Number(a.extraPerHour || 0).toFixed(2)}</span>
                            </div>
                            <div className="status-display">
                              <span className="status-label">Quantity (Kg):</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={a.quantity || ''}
                                onChange={(e) => handleTimeChange(person.id, 'quantity', e.target.value)}
                                className="time-edit"
                                style={{ width: 120 }}
                              />
                            </div>
                          </>
                        )}
                        <div className="status-display">
                          <span className="status-label">Extra Amount:</span>
                          {a.extraMode === 'without' ? (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={a.extraAmount != null ? a.extraAmount : ''}
                              onChange={(e) => handleExtraAmountChange(person.id, e.target.value)}
                              style={{ width: 120 }}
                            />
                          ) : (
                            <span>PKR {Number(a.extraAmount || 0).toFixed(2)}</span>
                          )}
                        </div>
                      </>
                    ) : null}

                    <button
                      className="btn-mark-person"
                      onClick={() => handleMarkPersonAttendance(person)}
                      disabled={isMarked}
                    >
                      {isMarked ? 'Already marked' : `Mark ${person.name} Attendance`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {lowTimeModal && (
        <div className="modal-overlay" onClick={closeLowTimeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Attendance appears short</h3>
            <p>Your recorded time is half or less than the scheduled time.</p>
            <p>Choose how to save this attendance:</p>
            <div style={{ marginTop: 8, marginBottom: 8 }}>
              {!lowTimeShowCustomInput ? (
                <button
                  type="button"
                  className="btn-small"
                  onClick={() => setLowTimeShowCustomInput(true)}
                >
                  Enter Custom Salary
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <label style={{ display: 'block', marginBottom: 6 }}>Custom salary (PKR):</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={lowTimeCustomSalary}
                    onChange={(e) => setLowTimeCustomSalary(e.target.value)}
                    placeholder="e.g. 250"
                    style={{ width: 140 }}
                  />
                  <button type="button" className="btn-small" onClick={() => { setLowTimeCustomSalary(''); }}>
                    New
                  </button>
                  <button type="button" className="btn-small" onClick={() => handleLowTimeChoice(lowTimeModal, 'present_custom', lowTimeCustomSalary)}>
                    Save Custom
                  </button>
                </div>
              )}
            </div>
            <div className="modal-actions">

<button type="button" className="btn-small" onClick={() => handleLowTimeChoice(lowTimeModal, 'absent')}>
                Mark Absent
              </button>
              <button type="button" className="btn-small" onClick={() => handleLowTimeChoice(lowTimeModal, 'present')}>
                Mark Present Anyway
              </button>
              <button type="button" className="btn-small" onClick={closeLowTimeModal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
