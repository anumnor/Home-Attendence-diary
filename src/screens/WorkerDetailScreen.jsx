import React, { useEffect, useMemo, useState } from 'react';
import '../styles/ViewAllScreen.css';
import { getDeductLoanFromSalary, getPayableHours, getAbsentFineEnabled, getAbsentFineMode, getAbsentFineThreshold, getAbsentFinePenalty, allocateSalaryPayment, getMonthPaymentTotal, calculateNextUnpaidBalance, calculateRemainingSalaryAfterExtra, calculateNextMonthRemaining, getBonusDetailForDate, calculateAttendanceAmount, getSalaryAlertEnabled, getInstallmentAlertEnabled, getPopupRuleForPerson, evaluateConditions, shouldShowPopup } from '../utils/dynamic';
import { getAttendanceRecordByWorkerAndDate, getAttendanceRecordsForWorker, getExtraSchedulesForWorkerAndMonth, updateWorkerSalaryInfo, getPaymentHistory, logPayment, getWorkerLoanBalance, getLoansForWorker, getInstallmentsForLoan, recordLoanPayment, updateLoanInstallment } from '../data/sqliteDb';

const weekdayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function formatWorkType(worktype) {
  if (!worktype) return 'Not specified';
  if (worktype === 'monthlyDays') return 'Multiple Days in a Week/Month';
  return worktype.charAt(0).toUpperCase() + worktype.slice(1);
}

function parseTime(timeStr) {
  if (!timeStr) return null;
  const [hours, minutes] = timeStr.split(':').map(Number);
  return { hours, minutes };
}

function calculateDurationInHours(start, end) {
  if (!start || !end) return 0;
  const startTime = parseTime(start);
  const endTime = parseTime(end);
  if (!startTime || !endTime) return 0;

  const startMinutes = startTime.hours * 60 + startTime.minutes;
  let endMinutes = endTime.hours * 60 + endTime.minutes;

  if (endMinutes <= startMinutes) {
    endMinutes += 24 * 60;
  }

  const diff = endMinutes - startMinutes;
  return diff > 0 ? diff / 60 : 0;
}

function formatCurrency(value) {
  return `PKR ${value.toFixed(0)}`;
}

function formatDateShort(dateStr) {
  if (!dateStr) return '';
  // Accept ISO (YYYY-MM-DD), timestamps, or locale strings
  let d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    // try YYYY-MM-DD without time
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

function AlertPopup({ title, message, onClose }) {
  return (
    <div className="popup-overlay">
      <div className="popup-content">
        <h3>{title}</h3>
        <p>{message}</p>
        <button type="button" onClick={onClose} style={{ marginTop: 16, padding: '8px 12px', borderRadius: 6, border: 'none', background: '#333', color: '#fff', cursor: 'pointer' }}>
          Close
        </button>
      </div>
    </div>
  );
}

function parseDateValue(value) {
  if (!value) return null;
  const raw = String(value).trim();

  if (/^\d{4}-\d{2}$/.test(raw)) {
    return new Date(`${raw}-01T00:00:00`);
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T00:00:00`);
  }

  if (/^\d{8}$/.test(raw)) {
    return new Date(`${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T00:00:00`);
  }

  const dateLike = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dateLike) {
    const [, first, second, yearText] = dateLike;
    const firstNum = Number(first);
    const secondNum = Number(second);
    const year = Number(yearText.length === 2 ? `20${yearText}` : yearText);

    if (Number.isFinite(year)) {
      if (firstNum > 12 && secondNum <= 12) {
        return new Date(`${year}-${String(secondNum).padStart(2, '0')}-01T00:00:00`);
      }

      if (secondNum > 12 && firstNum <= 12) {
        return new Date(`${year}-${String(firstNum).padStart(2, '0')}-01T00:00:00`);
      }

      if (firstNum <= 12 && secondNum <= 12) {
        return new Date(`${year}-${String(firstNum).padStart(2, '0')}-01T00:00:00`);
      }
    }
  }

  const iso = raw.replace(' ', 'T');
  const date = new Date(iso);
  if (!Number.isNaN(date.getTime())) {
    return date;
  }

  return null;
}

function getMonthKeyFromDateValue(value) {
  const date = parseDateValue(value);
  if (date && !Number.isNaN(date.getTime())) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  const raw = String(value || '').trim();
  const fallbackMatch = raw.match(/(\d{4})[-/](\d{1,2})/);
  if (fallbackMatch) {
    return `${fallbackMatch[1]}-${String(Number(fallbackMatch[2])).padStart(2, '0')}`;
  }

  return '';
}

function getPaymentMonth(payment) {
  if (!payment || typeof payment !== 'object') return '';
  return getMonthKeyFromDateValue(
    payment.payment_date || payment.created_at || payment.paymentDate || payment.date || payment.paid_at || payment.paidDate || ''
  );
}

function getServiceKind(service) {
  const normalized = String(service || '').toLowerCase();
  if (normalized.includes('newspap') || normalized.includes('newspaper')) return 'newspaper';
  if (normalized.includes('milk')) return 'milk';
  return 'hourly';
}

function calculateRecordAmount(person, record) {
  if (!record || record.status !== 'present') return 0;
  const customAmount = Number(record?.customDayAmount ?? record?.custom_day_amount ?? record?.custom_amount ?? 0);
  if (customAmount > 0) return customAmount;
  const serviceKind = getServiceKind(person.service);

  if (person.worktype === 'onceVisit' && (person.onceVisitMode || 'hour') === 'without') {
    const amount = Number(record.price_per_quantity ?? record.pricePerQuantity ?? person.pricePerQuantity ?? person.price_per_quantity ?? 0);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  }

  if (serviceKind === 'newspaper') {
    // Use the selected papers from the record, not all papers
    let paperData = record.paper;
    if (paperData && typeof paperData === 'string') {
      try {
        paperData = JSON.parse(paperData);
      } catch (e) {
        paperData = null;
      }
    }
    if (paperData && Array.isArray(paperData) && paperData.length > 0) {
      return paperData.reduce((sum, p) => sum + Number(p.price || 0), 0);
    }
    // Fallback to person's paperPrice if no paper data (backward compatibility)
    return person.paperPrice ? Number(person.paperPrice) : 0;
  }

  if (serviceKind === 'hourly' && record.time_in && record.time_out) {
    const actualHours = calculateDurationInHours(record.time_in, record.time_out);
    const scheduledHours = getScheduledHoursForDate(person, record.attendance_date || '');
    const payableHours = getPayableHours(actualHours, scheduledHours);
    const date = record.attendance_date || '';
    const isSunday = date ? new Date(`${date}T00:00:00`).getDay() === 0 : false;
    const overrideHourlyRate = Number.isFinite(Number(record.pricePerHour))
      ? Number(record.pricePerHour)
      : Number(record.price_per_hour || 0);
    const rate = overrideHourlyRate > 0
      ? overrideHourlyRate
      : (isSunday ? 2000 : Number(person.pricePerHour || 500));
    return payableHours > 0 ? payableHours * rate : 0;
  }

  return calculateAttendanceAmount(person, {
    ...record,
    status: record.status,
    quantity: record.quantity,
    pricePerQuantity: record.price_per_quantity,
    start: record.time_in,
    end: record.time_out,
  });
}

function calculateFixedSalary(person) {
  return Number(person.fixedSalary || 0);
}

function getExpectedMonthlyHours(person, selectedDate) {
  const worktype = person.worktype;
  if (worktype !== 'weekly' && worktype !== 'monthly' && worktype !== 'monthlyDays') {
    return 0;
  }

  const [yearText, monthText] = String(selectedDate || '').split('-');
  const year = Number(yearText);
  const month = Number(monthText) - 1;

  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    return 0;
  }

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const scheduledDays = person.daysWithTime || {};
  const scheduledDates = person.datesWithTime || {};
  let totalHours = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const weekdayName = weekdayNames[date.getDay()];
    if ((worktype === 'weekly' || worktype === 'monthlyDays') && scheduledDays[weekdayName]) {
      totalHours += calculateDurationInHours(scheduledDays[weekdayName].starttime, scheduledDays[weekdayName].endtime);
    }

    if ((worktype === 'monthly' || worktype === 'monthlyDays') && scheduledDates[day]) {
      totalHours += calculateDurationInHours(scheduledDates[day].starttime, scheduledDates[day].endtime);
    }
  }

  return totalHours;
}

function getScheduledHoursForDate(person, attendanceDate) {
  if (!attendanceDate) return 0;
  const [yearText, monthText, dayText] = String(attendanceDate).split('-');
  const year = Number(yearText);
  const month = Number(monthText) - 1;
  const day = Number(dayText);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return 0;
  }

  const weekdayName = weekdayNames[new Date(year, month, day).getDay()];
  const scheduledDays = person.daysWithTime || {};
  const scheduledDates = person.datesWithTime || {};

  if ((person.worktype === 'weekly' || person.worktype === 'monthlyDays') && scheduledDays[weekdayName]) {
    return calculateDurationInHours(scheduledDays[weekdayName].starttime, scheduledDays[weekdayName].endtime);
  }

  if ((person.worktype === 'monthly' || person.worktype === 'monthlyDays') && scheduledDates[day]) {
    return calculateDurationInHours(scheduledDates[day].starttime, scheduledDates[day].endtime);
  }

  return 0;
}

function getMonthlyFixedHourlyRate(person, selectedDate) {
  const fixedSalary = Number(person.fixedSalary || 0);
  if (!fixedSalary) {
    return 0;
  }

  const expectedHours = getExpectedMonthlyHours(person, selectedDate);
  if (expectedHours <= 0) {
    return fixedSalary;
  }

  return fixedSalary / expectedHours;
}

function usesMonthlyFixedSalary(person) {
  return Number(person.fixedSalary || 0) > 0 && (person.worktype === 'weekly' || person.worktype === 'monthly' || person.worktype === 'monthlyDays');
}

function calculateMonthlySalaryFromFixed(person, attendanceRecords, selectedDate) {
  const hourlyRate = getMonthlyFixedHourlyRate(person, selectedDate);
  const attendedHours = (attendanceRecords || []).reduce((sum, record) => {
    if (record.status !== 'present') {
      return sum;
    }
    if (Number(record.is_extra || 0) === 1) return sum;

    const customAmount = Number(record?.customDayAmount ?? record?.custom_day_amount ?? record?.custom_amount ?? 0);
    if (customAmount > 0) {
      return sum + (customAmount / hourlyRate);
    }

    const duration = calculateDurationInHours(record.time_in, record.time_out);
    const scheduledHours = getScheduledHoursForDate(person, record.attendance_date);
    const payableHours = getPayableHours(duration, scheduledHours);

    if (payableHours > 0) {
      return sum + payableHours;
    }

    return sum;
  }, 0);

  return hourlyRate * attendedHours;
}

function getExpectedMonthlyDays(person, selectedDate) {
  if (!selectedDate) return 0;
  const [yearText, monthText] = String(selectedDate).split('-');
  const year = Number(yearText);
  const month = Number(monthText) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(month)) return 0;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let count = 0;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const weekdayName = weekdayNames[date.getDay()];
    if ((person.worktype === 'weekly' || person.worktype === 'monthlyDays') && person.daysWithTime && person.daysWithTime[weekdayName]) {
      count += 1;
    }
    if ((person.worktype === 'monthly' || person.worktype === 'monthlyDays') && person.datesWithTime && person.datesWithTime[day]) {
      count += 1;
    }
    if (person.worktype === 'daily') {
      count += 1;
    }
    if (person.worktype === 'onceVisit' && person.onceVisitDate && person.onceVisitDate.startsWith(`${yearText}-${monthText}`)) {
      count = 1;
    }
  }

  return count;
}

function getDailySalaryPenaltyAmount(person, selectedDate) {
  if (usesMonthlyFixedSalary(person)) {
    const expectedDays = getExpectedMonthlyDays(person, selectedDate) || 1;
    const expectedHours = getExpectedMonthlyHours(person, selectedDate) || 0;
    const hourlyRate = getMonthlyFixedHourlyRate(person, selectedDate);
    const averageDayHours = expectedDays > 0 ? expectedHours / expectedDays : 1;
    return hourlyRate * (averageDayHours > 0 ? averageDayHours : 1);
  }

  const serviceKind = getServiceKind(person);
  if (serviceKind === 'hourly' && person.pricePerHour) {
    const baseRate = Number(person.pricePerHour || 500);
    return baseRate * 8;
  }

  if (serviceKind === 'milk' || serviceKind === 'newspaper') {
    const expectedDays = getExpectedMonthlyDays(person, selectedDate);
    if (expectedDays > 0 && Number(person.totalSalary || 0) > 0) {
      return Number(person.totalSalary) / expectedDays;
    }
  }

  return Number(person.pricePerHour || person.pricePerQuantity || 0) || 0;
}

export default function WorkerDetailScreen({ person, goBack }) {
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  const salaryAlertMessage = useMemo(() => {
    try {
      if (!selectedDate) return '';
      const sel = new Date(`${selectedDate}T00:00:00`);
      if (Number.isNaN(sel.getTime())) return '';

      // Salary day of month (default to 1st). Can be provided on `person.salaryDay`.
      const salaryDay = Number(person.salaryDay ?? 1) || 1;

      // Find next occurrence of salaryDay relative to selected date
      const candidateThisMonth = new Date(sel.getFullYear(), sel.getMonth(), salaryDay, 0, 0, 0);
      let nextSalaryDate = candidateThisMonth;
      if (candidateThisMonth.getTime() < sel.getTime()) {
        // salary day already passed this month — pick next month's salary day
        nextSalaryDate = new Date(sel.getFullYear(), sel.getMonth() + 1, salaryDay, 0, 0, 0);
      }

      const diffDays = Math.round((nextSalaryDate.getTime() - sel.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 0) return 'Salary is due today.';
      if (diffDays === 1) return 'Tomorrow is salary payment day.';
      return '';
    } catch (e) {
      return '';
    }
  }, [selectedDate, person.salaryDay]);
  const [showSalaryAlertPopup, setShowSalaryAlertPopup] = useState(false);
  const [alertMessageShownFor, setAlertMessageShownFor] = useState('');

  // Installment reminder popup state
  const [installmentAlertMessage, setInstallmentAlertMessage] = useState('');
  const [showInstallmentAlertPopup, setShowInstallmentAlertPopup] = useState(false);
  const [alertInstallmentShownFor, setAlertInstallmentShownFor] = useState('');
  const [showFineAlertPopup, setShowFineAlertPopup] = useState(false);
  const [fineAlertMessage, setFineAlertMessage] = useState('');
  const [fineAlertShownFor, setFineAlertShownFor] = useState('');
  const [showAttendanceAlertPopup, setShowAttendanceAlertPopup] = useState(false);
  const [attendanceAlertMessage, setAttendanceAlertMessage] = useState('');
  const [attendanceAlertShownFor, setAttendanceAlertShownFor] = useState('');
  const [showBonusAlertPopup, setShowBonusAlertPopup] = useState(false);
  const [bonusAlertMessage, setBonusAlertMessage] = useState('');
  const [bonusAlertShownFor, setBonusAlertShownFor] = useState('');
  const [showReminderAlertPopup, setShowReminderAlertPopup] = useState(false);
  const [reminderAlertMessage, setReminderAlertMessage] = useState('');
  const [reminderAlertShownFor, setReminderAlertShownFor] = useState('');
  const [showBirthdayAlertPopup, setShowBirthdayAlertPopup] = useState(false);
  const [birthdayAlertMessage, setBirthdayAlertMessage] = useState('');
  const [birthdayAlertShownFor, setBirthdayAlertShownFor] = useState('');
  const [showAnniversaryAlertPopup, setShowAnniversaryAlertPopup] = useState(false);
  const [anniversaryAlertMessage, setAnniversaryAlertMessage] = useState('');
  const [anniversaryAlertShownFor, setAnniversaryAlertShownFor] = useState('');
  const [showContractRenewalAlertPopup, setShowContractRenewalAlertPopup] = useState(false);
  const [contractRenewalAlertMessage, setContractRenewalAlertMessage] = useState('');
  const [contractRenewalAlertShownFor, setContractRenewalAlertShownFor] = useState('');
  const [showShiftChangeAlertPopup, setShowShiftChangeAlertPopup] = useState(false);
  const [shiftChangeAlertMessage, setShiftChangeAlertMessage] = useState('');
  const [shiftChangeAlertShownFor, setShiftChangeAlertShownFor] = useState('');
  const [showOvertimeAlertPopup, setShowOvertimeAlertPopup] = useState(false);
  const [overtimeAlertMessage, setOvertimeAlertMessage] = useState('');
  const [overtimeAlertShownFor, setOvertimeAlertShownFor] = useState('');
  const [showShortageAlertPopup, setShowShortageAlertPopup] = useState(false);
  const [shortageAlertMessage, setShortageAlertMessage] = useState('');
  const [shortageAlertShownFor, setShortageAlertShownFor] = useState('');
  const [showLowBalanceAlertPopup, setShowLowBalanceAlertPopup] = useState(false);
  const [lowBalanceAlertMessage, setLowBalanceAlertMessage] = useState('');
  const [lowBalanceAlertShownFor, setLowBalanceAlertShownFor] = useState('');
  const [showPaymentOverdueAlertPopup, setShowPaymentOverdueAlertPopup] = useState(false);
  const [paymentOverdueAlertMessage, setPaymentOverdueAlertMessage] = useState('');
  const [paymentOverdueAlertShownFor, setPaymentOverdueAlertShownFor] = useState('');
  const [showScheduleChangeAlertPopup, setShowScheduleChangeAlertPopup] = useState(false);
  const [scheduleChangeAlertMessage, setScheduleChangeAlertMessage] = useState('');
  const [scheduleChangeAlertShownFor, setScheduleChangeAlertShownFor] = useState('');
  const [showCustomAlertPopup, setShowCustomAlertPopup] = useState(false);
  const [customAlertMessage, setCustomAlertMessage] = useState('');
  const [customAlertShownFor, setCustomAlertShownFor] = useState('');
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [specialScheduleDates, setSpecialScheduleDates] = useState([]);
  const [attendanceLoaded, setAttendanceLoaded] = useState(false);
  const [todayRecord, setTodayRecord] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [salaryMessage, setSalaryMessage] = useState('');
  const [autoDeductLoanFromSalary, setAutoDeductLoanFromSalary] = useState(true);
  const [currentSalaryCredit, setCurrentSalaryCredit] = useState(Number(person.salaryCredit || 0));
  const [currentLoanBalance, setCurrentLoanBalance] = useState(Number(person.loanBalance || 0));
  const [currentUnpaidBalance, setCurrentUnpaidBalance] = useState(Number(person.unpaidBalance || 0));
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [loanSchedules, setLoanSchedules] = useState([]);
  const [editedInstallments, setEditedInstallments] = useState({});
  const [previousMonthAttendanceRecords, setPreviousMonthAttendanceRecords] = useState([]);

  const attendanceCounts = useMemo(() => {
    const records = Array.isArray(attendanceRecords) ? attendanceRecords : [];
    const presentCount = records.filter((record) => record.status === 'present').length;
    const absentCount = records.filter((record) => record.status === 'absent' && Number(record.is_extra || 0) !== 1).length;
    return { present: presentCount, absent: absentCount };
  }, [attendanceRecords]);

  useEffect(() => {
    // Respect worker-specific and global toggle
    if (!getSalaryAlertEnabled(person.id)) {
      setShowSalaryAlertPopup(false);
      setAlertMessageShownFor('');
      return;
    }

    if (salaryAlertMessage) {
      if (salaryAlertMessage !== alertMessageShownFor) {
        setShowSalaryAlertPopup(true);
        setAlertMessageShownFor(salaryAlertMessage);
      }
    } else {
      setShowSalaryAlertPopup(false);
      setAlertMessageShownFor('');
    }
  }, [salaryAlertMessage, alertMessageShownFor, person.id]);

  // compute installment alert message based on unpaid installments and selected date
  

  const dateForCalendar = useMemo(() => {
    // Normalize selectedDate into a Date at start of month
    try {
      if (!selectedDate) return new Date();
      const d = new Date(`${selectedDate}T00:00:00`);
      if (Number.isNaN(d.getTime())) {
        const parts = String(selectedDate).split('-');
        const year = Number(parts[0]);
        const month = Number(parts[1]) - 1;
        return new Date(year, month, 1);
      }
      return new Date(d.getFullYear(), d.getMonth(), 1);
    } catch (e) {
      return new Date();
    }
  }, [selectedDate]);

  const currentMonthKey = useMemo(() => {
    return `${dateForCalendar.getFullYear()}-${String(dateForCalendar.getMonth() + 1).padStart(2, '0')}`;
  }, [dateForCalendar]);

  useEffect(() => {
    let isMounted = true;

    setAttendanceLoaded(false);
    setAttendanceRecords([]);
    setSpecialScheduleDates([]);

    const loadRecords = async () => {
      try {
        const records = await getAttendanceRecordsForWorker(person.id, currentMonthKey);
        if (isMounted) {
          setAttendanceRecords(Array.isArray(records) ? records : []);
          setAttendanceLoaded(true);
        }
      } catch (error) {
        if (isMounted) {
          setAttendanceLoaded(true);
        }
        console.error('Failed to load attendance records:', error);
      }
    };

    const loadSpecialScheduleDays = async () => {
      try {
        const rows = await getExtraSchedulesForWorkerAndMonth(person.id, currentMonthKey);
        if (isMounted) {
          const normalizedRows = Array.isArray(rows) ? rows : [];
          setSpecialScheduleDates(normalizedRows.map((row) => row.attendance_date));
        }
      } catch (error) {
        console.error('Failed to load special schedule dates:', error);
      }
    };

    loadRecords();
    loadSpecialScheduleDays();

    return () => {
      isMounted = false;
    };
  }, [person.id, currentMonthKey]);

  useEffect(() => {
    let isMounted = true;

    const loadToday = async () => {
      try {
        const record = await getAttendanceRecordByWorkerAndDate(person.id, selectedDate);
        if (isMounted) {
          setTodayRecord(record);
        }
      } catch (error) {
        console.error('Failed to load today attendance record:', error);
      }
    };

    loadToday();

    return () => {
      isMounted = false;
    };
  }, [person.id, selectedDate]);

  useEffect(() => {
    let isMounted = true;

    const loadPaymentHistory = async () => {
      try {
        const history = await getPaymentHistory(person.id);
        if (isMounted) {
          setPaymentHistory(history);
        }
      } catch (error) {
        console.error('Failed to load payment history:', error);
      }
    };

    loadPaymentHistory();

    return () => {
      isMounted = false;
    };
  }, [person.id, selectedDate]);

  const loadLoanSchedules = async () => {
    const [loans, balance] = await Promise.all([
      getLoansForWorker(person.id),
      getWorkerLoanBalance(person.id)
    ]);
    const normalizedLoans = Array.isArray(loans) ? loans : [];
    const schedules = await Promise.all(normalizedLoans.map(async (loan) => {
      const installments = await getInstallmentsForLoan(loan.id);
      return {
        ...loan,
        installments: Array.isArray(installments) ? installments : []
      };
    }));
    setLoanSchedules(schedules);
    setCurrentLoanBalance(Number(balance || 0));
  };

  useEffect(() => {
    let isMounted = true;

    loadLoanSchedules().catch((error) => {
      if (isMounted) {
        console.error('Failed to load worker loan schedules:', error);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [person.id]);

  // compute installment alert message based on unpaid installments and selected date
  useEffect(() => {
    try {
      const fineRule = getPopupRuleForPerson('fine', person.id);
      if (fineRule && shouldShowPopup(fineRule, { absentCount: attendanceCounts.absent, presentCount: attendanceCounts.present, person })) {
        const message = `You have ${attendanceCounts.absent} unpaid absence${attendanceCounts.absent === 1 ? '' : 's'}.`;
        if (message !== fineAlertShownFor) {
          setFineAlertMessage(message);
          setShowFineAlertPopup(true);
          setFineAlertShownFor(message);
        }
      } else {
        setFineAlertMessage('');
        setShowFineAlertPopup(false);
        setFineAlertShownFor('');
      }
    } catch (e) {
      console.error('Failed to evaluate fine popup rule', e);
    }
  }, [attendanceCounts.absent, attendanceCounts.present, person.id, person, fineAlertShownFor]);

  useEffect(() => {
    try {
      const bonusRule = getPopupRuleForPerson('bonus', person.id);
      const performanceRating = Number(person.performanceRating ?? person.rating ?? 0);
      const shouldTriggerBonus = !!bonusRule && shouldShowPopup(bonusRule, {
        performanceRating,
        person,
        absentCount: attendanceCounts.absent,
        presentCount: attendanceCounts.present,
      });
      const message = shouldTriggerBonus
        ? `Bonus is available for this worker. Performance rating: ${performanceRating}.`
        : '';

      if (message !== bonusAlertShownFor) {
        setBonusAlertMessage(message);
        setShowBonusAlertPopup(Boolean(message));
        setBonusAlertShownFor(message);
      }
    } catch (e) {
      console.error('Failed to evaluate bonus popup rule', e);
      setBonusAlertMessage('');
      setShowBonusAlertPopup(false);
      setBonusAlertShownFor('');
    }
  }, [attendanceCounts.absent, attendanceCounts.present, bonusAlertShownFor, person.id, person.performanceRating, person.rating]);

  useEffect(() => {
    try {
      const attendanceRule = getPopupRuleForPerson('attendance', person.id);
      const missedAttendance = attendanceCounts.absent;
      const shouldTriggerAttendance = !!attendanceRule && shouldShowPopup(attendanceRule, {
        attendanceMissed: missedAttendance,
        absentCount: missedAttendance,
        presentCount: attendanceCounts.present,
        person,
      });
      const message = shouldTriggerAttendance
        ? `You have ${missedAttendance} missed attendance${missedAttendance === 1 ? '' : 's'}.`
        : '';

      if (message !== attendanceAlertShownFor) {
        setAttendanceAlertMessage(message);
        setShowAttendanceAlertPopup(Boolean(message));
        setAttendanceAlertShownFor(message);
      }
    } catch (e) {
      console.error('Failed to evaluate attendance popup rule', e);
      setAttendanceAlertMessage('');
      setShowAttendanceAlertPopup(false);
      setAttendanceAlertShownFor('');
    }
  }, [attendanceCounts.absent, attendanceCounts.present, attendanceAlertShownFor, person.id, person]);

  useEffect(() => {
    try {
      const reminderRule = getPopupRuleForPerson('reminder', person.id);
      const shouldTriggerReminder = Boolean(person.reminderEnabled) || (!!reminderRule && shouldShowPopup(reminderRule, {
        reminderEnabled: Boolean(person.reminderEnabled),
        person,
      }));
      const message = shouldTriggerReminder
        ? 'A reminder is active for this worker.'
        : '';

      if (message !== reminderAlertShownFor) {
        setReminderAlertMessage(message);
        setShowReminderAlertPopup(Boolean(message));
        setReminderAlertShownFor(message);
      }
    } catch (e) {
      console.error('Failed to evaluate reminder popup rule', e);
      setReminderAlertMessage('');
      setShowReminderAlertPopup(false);
      setReminderAlertShownFor('');
    }
  }, [person.id, person.reminderEnabled, reminderAlertShownFor]);

  useEffect(() => {
    try {
      const context = {
        person,
        selectedDate,
        absentCount: attendanceCounts.absent,
        presentCount: attendanceCounts.present,
        attendanceMissed: attendanceCounts.absent,
        balance: Number(person.balance || 0),
        overdueDays: Number(person.overdueDays || 0),
        overtimeHours: Number(person.overtimeHours || 0),
        stockShortage: Boolean(person.stockShortage),
        scheduleChanged: Boolean(person.scheduleChanged),
        shiftChanged: Boolean(person.shiftChanged),
        customFlag: Boolean(person.customFlag),
        contractExpiresInDays: Number(person.contractExpiresInDays || 0),
        isBirthday: Boolean(person.isBirthday),
        isAnniversary: Boolean(person.isAnniversary),
      };

      const birthdayRule = getPopupRuleForPerson('birthday', person.id);
      const shouldTriggerBirthday = Boolean(person.isBirthday) || (!!birthdayRule && shouldShowPopup(birthdayRule, context));
      const birthdayMessage = shouldTriggerBirthday
        ? `Birthday today for ${person.name || 'this worker'}.`
        : '';
      if (birthdayMessage !== birthdayAlertShownFor) {
        setBirthdayAlertMessage(birthdayMessage);
        setShowBirthdayAlertPopup(Boolean(birthdayMessage));
        setBirthdayAlertShownFor(birthdayMessage);
      }

      const anniversaryRule = getPopupRuleForPerson('anniversary', person.id);
      const shouldTriggerAnniversary = Boolean(person.isAnniversary) || (!!anniversaryRule && shouldShowPopup(anniversaryRule, context));
      const anniversaryMessage = shouldTriggerAnniversary
        ? `Anniversary today for ${person.name || 'this worker'}.`
        : '';
      if (anniversaryMessage !== anniversaryAlertShownFor) {
        setAnniversaryAlertMessage(anniversaryMessage);
        setShowAnniversaryAlertPopup(Boolean(anniversaryMessage));
        setAnniversaryAlertShownFor(anniversaryMessage);
      }

      const contractRule = getPopupRuleForPerson('contractRenewal', person.id);
      const contractDaysRemaining = Number(person.contractExpiresInDays || 0);
      const shouldTriggerContractRenewal = !!contractRule && shouldShowPopup(contractRule, context);
      const contractMessage = shouldTriggerContractRenewal
        ? (contractDaysRemaining <= 0
          ? 'Contract renewal is due today.'
          : `Contract renewal is due in ${contractDaysRemaining} day${contractDaysRemaining === 1 ? '' : 's'}.`)
        : '';
      if (contractMessage !== contractRenewalAlertShownFor) {
        setContractRenewalAlertMessage(contractMessage);
        setShowContractRenewalAlertPopup(Boolean(contractMessage));
        setContractRenewalAlertShownFor(contractMessage);
      }

      const shiftRule = getPopupRuleForPerson('shiftChange', person.id);
      const shouldTriggerShiftChange = Boolean(person.shiftChanged) || (!!shiftRule && shouldShowPopup(shiftRule, context));
      const shiftMessage = shouldTriggerShiftChange
        ? 'A shift change is pending for this worker.'
        : '';
      if (shiftMessage !== shiftChangeAlertShownFor) {
        setShiftChangeAlertMessage(shiftMessage);
        setShowShiftChangeAlertPopup(Boolean(shiftMessage));
        setShiftChangeAlertShownFor(shiftMessage);
      }

      const overtimeRule = getPopupRuleForPerson('overtime', person.id);
      const shouldTriggerOvertime = Number(person.overtimeHours || 0) > 0 || (!!overtimeRule && shouldShowPopup(overtimeRule, context));
      const overtimeMessage = shouldTriggerOvertime
        ? `Overtime recorded: ${Number(person.overtimeHours || 0)} hour${Number(person.overtimeHours || 0) === 1 ? '' : 's'}.`
        : '';
      if (overtimeMessage !== overtimeAlertShownFor) {
        setOvertimeAlertMessage(overtimeMessage);
        setShowOvertimeAlertPopup(Boolean(overtimeMessage));
        setOvertimeAlertShownFor(overtimeMessage);
      }

      const shortageRule = getPopupRuleForPerson('shortage', person.id);
      const shouldTriggerShortage = Boolean(person.stockShortage) || (!!shortageRule && shouldShowPopup(shortageRule, context));
      const shortageMessage = shouldTriggerShortage
        ? 'Stock shortage detected for this worker.'
        : '';
      if (shortageMessage !== shortageAlertShownFor) {
        setShortageAlertMessage(shortageMessage);
        setShowShortageAlertPopup(Boolean(shortageMessage));
        setShortageAlertShownFor(shortageMessage);
      }

      const lowBalanceRule = getPopupRuleForPerson('lowBalance', person.id);
      const shouldTriggerLowBalance = !!lowBalanceRule && shouldShowPopup(lowBalanceRule, context);
      const lowBalanceMessage = shouldTriggerLowBalance
        ? `Balance is below the alert threshold for ${person.name || 'this worker'}.`
        : '';
      if (lowBalanceMessage !== lowBalanceAlertShownFor) {
        setLowBalanceAlertMessage(lowBalanceMessage);
        setShowLowBalanceAlertPopup(Boolean(lowBalanceMessage));
        setLowBalanceAlertShownFor(lowBalanceMessage);
      }

      const overdueRule = getPopupRuleForPerson('paymentOverdue', person.id);
      const shouldTriggerOverdue = Number(person.overdueDays || 0) > 0 || (!!overdueRule && shouldShowPopup(overdueRule, context));
      const overdueMessage = shouldTriggerOverdue
        ? 'Payment is overdue for this worker.'
        : '';
      if (overdueMessage !== paymentOverdueAlertShownFor) {
        setPaymentOverdueAlertMessage(overdueMessage);
        setShowPaymentOverdueAlertPopup(Boolean(overdueMessage));
        setPaymentOverdueAlertShownFor(overdueMessage);
      }

      const scheduleRule = getPopupRuleForPerson('scheduleChange', person.id);
      const shouldTriggerScheduleChange = Boolean(person.scheduleChanged) || (!!scheduleRule && shouldShowPopup(scheduleRule, context));
      const scheduleMessage = shouldTriggerScheduleChange
        ? 'Schedule change detected for this worker.'
        : '';
      if (scheduleMessage !== scheduleChangeAlertShownFor) {
        setScheduleChangeAlertMessage(scheduleMessage);
        setShowScheduleChangeAlertPopup(Boolean(scheduleMessage));
        setScheduleChangeAlertShownFor(scheduleMessage);
      }

      const customRule = getPopupRuleForPerson('custom', person.id);
      const shouldTriggerCustom = Boolean(person.customFlag) || (!!customRule && shouldShowPopup(customRule, context));
      const customMessage = shouldTriggerCustom
        ? 'A custom popup rule is active for this worker.'
        : '';
      if (customMessage !== customAlertShownFor) {
        setCustomAlertMessage(customMessage);
        setShowCustomAlertPopup(Boolean(customMessage));
        setCustomAlertShownFor(customMessage);
      }
    } catch (e) {
      console.error('Failed to evaluate additional popup rules', e);
    }
  }, [attendanceCounts.absent, attendanceCounts.present, birthdayAlertShownFor, anniversaryAlertShownFor, contractRenewalAlertShownFor, shiftChangeAlertShownFor, overtimeAlertShownFor, shortageAlertShownFor, lowBalanceAlertShownFor, paymentOverdueAlertShownFor, scheduleChangeAlertShownFor, customAlertShownFor, person.id, person.name, person.balance, person.overdueDays, person.overtimeHours, person.stockShortage, person.scheduleChanged, person.shiftChanged, person.customFlag, person.contractExpiresInDays, person.isBirthday, person.isAnniversary, selectedDate]);

  useEffect(() => {
    try {
      // Respect global toggle for installment reminders
      if (!getInstallmentAlertEnabled(person.id)) {
        setInstallmentAlertMessage('');
        setShowInstallmentAlertPopup(false);
        setAlertInstallmentShownFor('');
        return;
      }
      const reminderDays = Number(person.installmentReminderDays ?? 1);
      const sel = selectedDate ? new Date(selectedDate + 'T00:00:00') : new Date();
      let message = '';

      const upcoming = [];
      (loanSchedules || []).forEach((loan) => {
        (loan.installments || []).forEach((inst) => {
          if (String(inst.status || '').toLowerCase() === 'paid') return;
          const dueRaw = inst.due_date || inst.dueDate || inst.due;
          if (!dueRaw) return;
          const due = new Date(String(dueRaw).includes('T') ? dueRaw : `${String(dueRaw)}T00:00:00`);
          if (Number.isNaN(due.getTime())) return;
          const diff = Math.ceil((due.getTime() - sel.getTime()) / (1000 * 60 * 60 * 24));
          if (diff === 0) {
            upcoming.push({ loan, inst, diff });
          } else if (diff === reminderDays) {
            upcoming.push({ loan, inst, diff });
          }
        });
      });

      if (upcoming.length > 0) {
        // Prefer today messages first
        const todayList = upcoming.filter(i => i.diff === 0);
        const beforeList = upcoming.filter(i => i.diff !== 0);

        if (todayList.length > 0) {
          const first = todayList[0];
          message = `Installment due today for ${first.loan.name || first.loan.title || 'Loan'} — PKR ${Number(first.inst.amount || first.inst.due_amount || 0)}`;
        } else {
          const first = beforeList[0];
          const when = reminderDays === 1 ? 'tomorrow' : `in ${reminderDays} days`;
          message = `Installment due ${when} for ${first.loan.name || first.loan.title || 'Loan'} — PKR ${Number(first.inst.amount || first.inst.due_amount || 0)}`;
        }
      }

      if (message) {
        if (message !== alertInstallmentShownFor) {
          setInstallmentAlertMessage(message);
          setShowInstallmentAlertPopup(true);
          setAlertInstallmentShownFor(message);
        }
      } else {
        setInstallmentAlertMessage('');
        setShowInstallmentAlertPopup(false);
        setAlertInstallmentShownFor('');
      }
    } catch (e) {
      console.error('Failed to compute installment reminders', e);
    }
  }, [loanSchedules, selectedDate, person.installmentReminderDays, alertInstallmentShownFor]);

  const handleEditInstallmentChange = (installmentId, field, value) => {
    setEditedInstallments((current) => ({
      ...current,
      [installmentId]: { ...(current[installmentId] || {}), [field]: value }
    }));
  };

  const handleSaveInstallment = async (installment) => {
    const changes = editedInstallments[installment.id] || {};
    const amount = Number(changes.amount ?? installment.amount);
    const dueDate = changes.dueDate || installment.due_date;
    if (!Number.isFinite(amount) || amount < 0 || !dueDate) {
      setSalaryMessage('Enter a valid installment amount and due date.');
      return;
    }

    try {
      await updateLoanInstallment(installment.id, amount, dueDate);
      await loadLoanSchedules();
      await getWorkerLoanBalance(person.id).then((balance) => setCurrentLoanBalance(balance));
      setEditedInstallments((current) => {
        const next = { ...current };
        delete next[installment.id];
        return next;
      });
      setSalaryMessage('Installment updated.');
    } catch (error) {
      console.error('Failed to update installment:', error);
      setSalaryMessage('Failed to update installment.');
    }
  };

  const handlePayInstallment = async (loan, installment) => {
    const amount = Number(installment.amount) - Number(installment.paid_amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      setSalaryMessage('Nothing to pay for this installment.');
      return;
    }

    try {
      await recordLoanPayment(loan.id, installment.id, person.id, amount, 'Installment payment', selectedDate);
      await loadLoanSchedules();
      const [balance, history] = await Promise.all([
        getWorkerLoanBalance(person.id),
        getPaymentHistory(person.id)
      ]);
      setCurrentLoanBalance(balance);
      setPaymentHistory(history);
      setSalaryMessage('Installment payment recorded.');
    } catch (error) {
      console.error('Failed to record installment payment:', error);
      setSalaryMessage('Failed to record installment payment.');
    }
  };

  const todayAmount = useMemo(() => {
    if (!todayRecord) return 0;
    if (Number(todayRecord.is_extra || 0) === 1) return 0;
    return calculateRecordAmount(person, todayRecord);
  }, [person, todayRecord]);

  const todayExtra = useMemo(() => {
    return Number(todayRecord?.extra_amount || 0);
  }, [todayRecord]);

  const monthlyExtra = useMemo(() => {
    return (attendanceRecords || []).reduce((sum, record) => {
      if (record.status !== 'present') return sum;
      if (Number(record.is_extra || 0) !== 1) return sum;
      return sum + Number(record.extra_amount || 0);
    }, 0);
  }, [attendanceRecords]);

  const monthlyAmount = useMemo(() => {
    const serviceKind = getServiceKind(person.service);
    const isFixedMonthly = Number(person.fixedSalary || 0) > 0 && (person.worktype === 'weekly' || person.worktype === 'monthly' || person.worktype === 'monthlyDays');

    if (isFixedMonthly && serviceKind === 'hourly') {
      return calculateMonthlySalaryFromFixed(person, attendanceRecords, selectedDate);
    }

    return attendanceRecords.reduce((sum, record) => {
      if (Number(record.is_extra || 0) === 1) return sum;
      return sum + calculateRecordAmount(person, record);
    }, 0);
  }, [attendanceRecords, person, selectedDate]);
    
  const monthlyPenalty = useMemo(() => {
    const unpaidAbsentCount = attendanceRecords
      .filter((r) => r.status === 'absent'
        && Number(r.is_extra || 0) !== 1
        && !specialScheduleDates.includes(r.attendance_date)
        && String(r.absent_payment_status || 'unpaid').toLowerCase() !== 'paid')
      .length;

    const perDaySalary = getDailySalaryPenaltyAmount(person, selectedDate);

    return getAbsentFinePenalty({
      absentCount: unpaidAbsentCount,
      enabled: getAbsentFineEnabled(),
      mode: getAbsentFineMode(),
      threshold: getAbsentFineThreshold(),
      perDaySalary,
      workerId: person?.id || person?.worker_id || '',
    });
  }, [attendanceRecords, specialScheduleDates, person, selectedDate]);


  const bonusDetail = useMemo(() => {
    if (!attendanceLoaded || attendanceRecords.length === 0) {
      return { amount: 0, mode: 'disabled', label: '' };
    }

    try {
      const perDaySalary = getDailySalaryPenaltyAmount(person, selectedDate);
      return getBonusDetailForDate({
        absentCount: attendanceCounts.absent,
        presentCount: attendanceCounts.present,
        workerId: person.id,
        monthKey: currentMonthKey,
        dateKey: selectedDate,
        perDaySalary,
      });
    } catch (e) {
      return { amount: 0, mode: 'disabled', label: '' };
    }
  }, [attendanceCounts, attendanceLoaded, attendanceRecords.length, person, selectedDate, currentMonthKey]);

  const monthlyTotalEarnings = Number(monthlyAmount || 0) + Number(monthlyExtra || 0) + Number(bonusDetail?.amount || 0);
  const totalSalary = monthlyTotalEarnings - Number(monthlyPenalty || 0);
  const salaryCredit = Number(currentSalaryCredit || 0);
  const loanBalance = Number(currentLoanBalance || 0);
  const unpaidBalance = Number(currentUnpaidBalance || 0);
  


  const currentMonthPaidSalary = useMemo(() => {
    return getMonthPaymentTotal(paymentHistory, currentMonthKey);
  }, [paymentHistory, currentMonthKey]);

  const paidSalary = Number(currentMonthPaidSalary || 0);

  const currentMonthLoanPaid = useMemo(() => {
    if (!Array.isArray(paymentHistory) || paymentHistory.length === 0) return 0;

    return paymentHistory.reduce((sum, payment) => {
      const type = String(payment.payment_type || '').toLowerCase();
      const month = getPaymentMonth(payment);
      const isLoanPayment = type.startsWith('loan');

      if (!isLoanPayment || month !== currentMonthKey) {
        return sum;
      }

      return sum + Number(payment.amount || 0);
    }, 0);
  }, [paymentHistory, currentMonthKey]);

  const currentMonthLoanForDisplay = useMemo(() => {
    if (!loanSchedules || loanSchedules.length === 0) return 0;

    const paymentMap = new Map(paymentHistory.map((payment) => [Number(payment.id), payment]));

    return loanSchedules.reduce((sum, loan) => {
      return sum + (loan.installments || []).reduce((loanSum, installment) => {
        if (String(installment.status || '').toLowerCase() !== 'paid') {
          return loanSum;
        }

        const paymentId = Number(installment.payment_history_id || 0);
        if (!paymentId) {
          return loanSum;
        }

        const payment = paymentMap.get(paymentId);
        if (!payment) {
          return loanSum;
        }

        const month = getPaymentMonth(payment);
        if (month !== currentMonthKey) {
          return loanSum;
        }

        const notes = String(payment.notes || '').toLowerCase();
        if (notes.includes('deducted from salary')) {
          return loanSum;
        }

        return loanSum + Number(payment.amount || 0);
      }, 0);
    }, 0);
  }, [loanSchedules, paymentHistory, currentMonthKey]);

  const currentMonthLoanDeductionAmount = useMemo(() => {
    return Math.max(0, currentMonthLoanPaid);
  }, [currentMonthLoanPaid]);

  const currentMonthPaymentHistory = useMemo(() => {
    if (!Array.isArray(paymentHistory)) return [];
    return paymentHistory.filter((payment) => {
      const month = getPaymentMonth(payment);
      return month === currentMonthKey;
    });
  }, [paymentHistory, currentMonthKey]);

  const currentMonthSalaryPayments = useMemo(() => {
    return currentMonthPaymentHistory.filter((payment) => {
      const type = String(payment.payment_type || '').toLowerCase();
      if (type === 'direct' || type === 'salary') return true;
      return !type.startsWith('loan') && type !== 'installment' && type !== 'carry-over' && type !== 'carryover';
    });
  }, [currentMonthPaymentHistory]);

  const currentMonthInstallmentPayments = useMemo(() => {
    return currentMonthPaymentHistory.filter((payment) => {
      const type = String(payment.payment_type || '').toLowerCase();
      return type === 'loan' || type === 'installment' || type === 'emi' || type === 'loan_payment';
    });
  }, [currentMonthPaymentHistory]);

  const currentMonthCarryOverPayments = useMemo(() => {
    return currentMonthPaymentHistory.filter((payment) => {
      const type = String(payment.payment_type || '').toLowerCase();
      return type === 'carry-over' || type === 'carryover' || type === 'other';
    });
  }, [currentMonthPaymentHistory]);

  const remainingSalary = calculateRemainingSalaryAfterExtra({
    totalSalary,
    paidSalary,
    currentMonthLoanPaid,
    extraPayment: 0,
  });
  const nextMonthRemaining = calculateNextMonthRemaining({
    currentMonthDue: totalSalary,
    paidThisMonth: paidSalary,
    loanDeductionThisMonth: currentMonthLoanPaid,
  });
  const finalCurrentEarning = Math.max(0, totalSalary - currentMonthLoanDeductionAmount);

  const totalLoanPaid = useMemo(() => {
    if (!paymentHistory || paymentHistory.length === 0) return 0;
    return paymentHistory.reduce((sum, p) => {
      const type = String(p.payment_type || '').toLowerCase();
      return type.startsWith('loan') ? sum + Number(p.amount || 0) : sum;
    }, 0);
  }, [paymentHistory]);

  

  const previousMonthKey = useMemo(() => {
    const prev = new Date(dateForCalendar);
    prev.setMonth(prev.getMonth() - 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
  }, [dateForCalendar]);

  const previousMonthPaid = useMemo(() => {
    if (!paymentHistory || paymentHistory.length === 0) return 0;
    return paymentHistory.reduce((sum, p) => {
      try {
        const month = (p.created_at || '').slice(0, 7);
        // exclude loan-related payments from previous-month salary totals
        if (month === previousMonthKey && !(String(p.payment_type || '').toLowerCase().startsWith('loan'))) {
          return sum + Number(p.amount || 0);
        }
      } catch (e) {
        // ignore parsing errors
      }
      return sum;
    }, 0);
  }, [paymentHistory, previousMonthKey]);

  const previousMonthTotalSalary = useMemo(() => {
    if (!previousMonthAttendanceRecords || previousMonthAttendanceRecords.length === 0) return 0;
    if (Number(person.fixedSalary || 0) > 0 && (person.worktype === 'weekly' || person.worktype === 'monthly' || person.worktype === 'monthlyDays')) {
      return calculateMonthlySalaryFromFixed(person, previousMonthAttendanceRecords, `${previousMonthKey}-01`);
    }
    return previousMonthAttendanceRecords.reduce((sum, record) => {
      if (Number(record.is_extra || 0) === 1) return sum;
      return sum + calculateRecordAmount(person, record);
    }, 0);
  }, [previousMonthAttendanceRecords, person, previousMonthKey]);

  const previousMonthDue = Math.max(0, previousMonthTotalSalary - previousMonthPaid);
  const hasCurrentMonthSalaryPayment = Array.isArray(paymentHistory) && paymentHistory.some((payment) => {
    const paymentMonth = getMonthKeyFromDateValue(payment.payment_date || payment.created_at);
    const paymentType = String(payment.payment_type || '').toLowerCase();
    return paymentMonth === currentMonthKey && !paymentType.startsWith('loan');
  });
  const carriedUnpaid = Math.max(0, Number(unpaidBalance || 0));
  const effectivePreviousMonthDue = carriedUnpaid > 0 ? carriedUnpaid : previousMonthDue;
  const effectivePaidSalary = paidSalary;
  const effectiveRemaining = calculateRemainingSalaryAfterExtra({
    totalSalary,
    paidSalary: effectivePaidSalary,
    currentMonthLoanPaid,
    extraPayment: 0,
  });
  const effectiveOwed = Number(effectivePreviousMonthDue || 0) + Number(effectiveRemaining || 0);
  const owedAmount = Number(effectiveOwed || 0);

  const goToPrevMonth = () => {
    const d = new Date(dateForCalendar);
    d.setMonth(d.getMonth() - 1);
    const newSelected = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(1).padStart(2, '0')}`;
    setSelectedDate(newSelected);
  };

  const goToNextMonth = () => {
    const d = new Date(dateForCalendar);
    d.setMonth(d.getMonth() + 1);
    const newSelected = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(1).padStart(2, '0')}`;
    setSelectedDate(newSelected);
  };

  const monthDays = useMemo(() => {
    const daysInMonth = new Date(dateForCalendar.getFullYear(), dateForCalendar.getMonth() + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => i + 1);
  }, [dateForCalendar]);

  const monthName = dateForCalendar.toLocaleString('default', { month: 'long' });
  const yearNumber = dateForCalendar.getFullYear();

  const selectedMonthKey = `${yearNumber}-${String(dateForCalendar.getMonth() + 1).padStart(2, '0')}`;

  const attendanceMap = useMemo(() => {
    return attendanceRecords.reduce((map, record) => {
      const day = Number(record.attendance_date.split('-')[2]);
      map[day] = record;
      return map;
    }, {});
  }, [attendanceRecords]);

  const handleDaySelect = (day) => {
    const dayKey = String(day).padStart(2, '0');
    setSelectedDate(`${yearNumber}-${String(dateForCalendar.getMonth() + 1).padStart(2, '0')}-${dayKey}`);
  };

//  const handleDayySelect = (day) => {
//     const dayKeys = String(day).padStart(2, '0');
//     setSelectedDate(`${yearNumber}-${String(dateForCalendar.getMonth() + 1).padStart(2, '0')}-${dayKey}`);
//   };


  React.useEffect(() => {
    setCurrentSalaryCredit(Number(person.salaryCredit || 0));
    setCurrentLoanBalance(Number(person.loanBalance || 0));
    setCurrentUnpaidBalance(Number(person.unpaidBalance || 0));
  }, [person.salaryCredit, person.loanBalance, person.unpaidBalance]);

  React.useEffect(() => {
    let isMounted = true;
    const loadPreviousMonthRecords = async () => {
      try {
        const records = await getAttendanceRecordsForWorker(person.id, previousMonthKey);
        if (isMounted) {
          setPreviousMonthAttendanceRecords(records);
        }
      } catch (error) {
        console.error('Failed to load previous month attendance records:', error);
      }
    };

    loadPreviousMonthRecords();

    return () => {
      isMounted = false;
    };
  }, [person.id, previousMonthKey]);

  const getOutstandingLoanInstallments = (maximumAmount) => {
    const installments = loanSchedules
      .flatMap((loan) => loan.installments.map((installment) => ({ loan, installment })))
      .filter(({ installment }) => installment.status !== 'paid')
      .sort((left, right) => String(left.installment.due_date).localeCompare(String(right.installment.due_date)));

    const candidates = [];
    let remainingQuota = Math.max(0, Number(maximumAmount));

    for (const item of installments) {
      const outstanding = Math.max(0, Number(item.installment.amount || 0) - Number(item.installment.paid_amount || 0));
      if (outstanding <= 0) {
        continue;
      }

      const deduction = Math.min(remainingQuota, outstanding);
      if (deduction <= 0) {
        break;
      }

      candidates.push({ ...item, deduction });
      remainingQuota -= deduction;

      if (remainingQuota <= 0) {
        break;
      }
    }

    return candidates;
  };

  const applyLoanDeduction = async (grossAmount) => {
    if (!getDeductLoanFromSalary()) {
      return 0;
    }

    const candidates = getOutstandingLoanInstallments(grossAmount);
    if (candidates.length === 0) {
      return 0;
    }

    let totalDeduction = 0;
    for (const item of candidates) {
      await recordLoanPayment(
        item.loan.id,
        item.installment.id,
        person.id,
        item.deduction,
        'Deducted from salary',
        selectedDate
      );
      totalDeduction += item.deduction;
    }

    return totalDeduction;
  };

  const handleSalaryPayment = async (e) => {
    e.preventDefault();
    const amount = Number(paymentAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setSalaryMessage('Please enter a valid payment amount.');
      return;
    }

    let loanDeduction = 0;
    if (autoDeductLoanFromSalary && getDeductLoanFromSalary()) {
      try {
        loanDeduction = await applyLoanDeduction(amount);
      } catch (error) {
        console.error('Failed to deduct loan installment from salary:', error);
        setSalaryMessage('Failed to deduct loan installment from salary.');
        return;
      }
    }

    const salaryAmount = Math.max(0, amount - loanDeduction);
    const nextPaidSalary = paidSalary + salaryAmount;

    try {
      await updateWorkerSalaryInfo(person.id, {
        paidSalary: nextPaidSalary
      });
      if (salaryAmount > 0) {
        await logPayment(person.id, salaryAmount, 'direct', 'Net salary after loan deduction', selectedDate);
      }

      const updatedHistory = await getPaymentHistory(person.id);
      setPaymentHistory(updatedHistory);
      await loadLoanSchedules();
      const updatedLoanBalance = await getWorkerLoanBalance(person.id);
      setCurrentLoanBalance(updatedLoanBalance);
      setCurrentSalaryCredit(Math.max(0, salaryCredit));
      setPaymentAmount('');

      const paymentMessage = loanDeduction > 0
        ? `Salary PKR ${salaryAmount} saved. Loan installment PKR ${loanDeduction} deducted.`
        : `Payment of PKR ${amount} saved.`;

      setSalaryMessage(paymentMessage);
    } catch (error) {
      console.error('Failed to update salary payment:', error);
      setSalaryMessage('Failed to save payment.');
    }
  };

  const handlePayAllOwed = async (e) => {
    e.preventDefault();
    const owed = Number(effectiveOwed || 0);

    if (!Number.isFinite(owed) || owed <= 0) {
      setSalaryMessage('Nothing owed right now.');
      return;
    }

    let loanDeduction = 0;
    if (autoDeductLoanFromSalary && getDeductLoanFromSalary()) {
      try {
        loanDeduction = await applyLoanDeduction(owed);
      } catch (error) {
        console.error('Failed to deduct loan installment from salary:', error);
        setSalaryMessage('Failed to deduct loan installment from salary.');
        return;
      }
    }
    const currentMonthDue = Math.max(0, effectiveRemaining);
    const previousDue = Math.max(0, effectivePreviousMonthDue);
    const salaryAmount = Math.max(0, owed - loanDeduction);
    const allocation = allocateSalaryPayment({
      amount: salaryAmount,
      currentDue: currentMonthDue,
      previousDue,
      carriedCredit: salaryCredit,
    });
    const payToThisMonth = allocation.payToCurrent;
    const payToPrevious = allocation.payToPrevious;
    const extra = allocation.extra;
    const nextPaid = paidSalary + payToThisMonth;
    const nextCredit = Math.max(0, salaryCredit + extra - allocation.usedCredit);
    const nextUnpaid = calculateNextUnpaidBalance({
      previousDue,
      currentDue: currentMonthDue,
      payToPrevious,
      payToCurrent: payToThisMonth,
    });

    try {
      await updateWorkerSalaryInfo(person.id, {
        paidSalary: nextPaid,
        salaryCredit: nextCredit,
        unpaidBalance: 0
      });
      if (salaryAmount > 0) {
        await logPayment(person.id, salaryAmount, 'direct', 'Pay all owed after loan deduction', selectedDate);
      }

      const updatedHistory = await getPaymentHistory(person.id);
      setPaymentHistory(updatedHistory);
      await loadLoanSchedules();
      const updatedLoanBalance = await getWorkerLoanBalance(person.id);
      setCurrentLoanBalance(updatedLoanBalance);

      setCurrentSalaryCredit(nextCredit);
      setCurrentUnpaidBalance(0);
      setPaymentAmount('');
      setSalaryMessage(loanDeduction > 0
        ? `Paid salary PKR ${salaryAmount}. Loan installment PKR ${loanDeduction} deducted.`
        : `Paid owed PKR ${owed}.`);
    } catch (error) {
      console.error('Failed to pay all owed:', error);
      setSalaryMessage('Failed to pay owed amount.');
    }
  };

  const handleCarryExtraToNextMonth = async (e) => {
    e.preventDefault();
    const amount = Number(paymentAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setSalaryMessage('Please enter a valid payment amount.');
      return;
    }

    if (remainingSalary <= 0) {
      setSalaryMessage('No positive salary is due to carry forward. Use Advance Loan if you need to pay early.');
      return;
    }

    const payNow = Math.min(amount, remainingSalary);
    const carryAmount = Math.max(0, amount - payNow);
    const nextPaid = paidSalary + payNow;
    const nextCredit = salaryCredit + carryAmount;

    try {
      await updateWorkerSalaryInfo(person.id, {
        paidSalary: nextPaid,
        salaryCredit: nextCredit
      });
      
      const paymentNote = payNow > 0 ? `Payment: PKR ${payNow}, Carry: PKR ${carryAmount}` : `Carry: PKR ${carryAmount}`;
      await logPayment(person.id, amount, 'carry-over', paymentNote, selectedDate);

      const updatedHistory = await getPaymentHistory(person.id);
      setPaymentHistory(updatedHistory);
      
      setCurrentSalaryCredit(nextCredit);
      setPaymentAmount('');
      if (carryAmount > 0) {
        setSalaryMessage(`PKR ${carryAmount} carried to next month.`);
      } else {
        setSalaryMessage('No extra amount to carry; payment applied to this month.');
      }
    } catch (error) {
      console.error('Failed to carry extra payment:', error);
      setSalaryMessage('Failed to carry extra payment.');
    }
  };

  return (
    <div className="screen">
      <button className="btn-secondary" onClick={goBack}>← Back</button>

      <div className="viewall-header">
        <h2>Provider Detail</h2>
      </div>

      <div className="date-picker-row" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
        <label htmlFor="selectedDate" style={{ fontWeight: 600 }}>Selected Date:</label>
        <input
          id="selectedDate"
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid #ccc' }}
        />
      </div>

      {showSalaryAlertPopup && (
        <AlertPopup title="Salary Alert" message={salaryAlertMessage} onClose={() => setShowSalaryAlertPopup(false)} />
      )}

      {showInstallmentAlertPopup && (
        <AlertPopup title="Installment Reminder" message={installmentAlertMessage} onClose={() => setShowInstallmentAlertPopup(false)} />
      )}

      {showFineAlertPopup && (
        <AlertPopup title="Fine Alert" message={fineAlertMessage} onClose={() => setShowFineAlertPopup(false)} />
      )}

      {showAttendanceAlertPopup && (
        <AlertPopup title="Attendance Alert" message={attendanceAlertMessage} onClose={() => setShowAttendanceAlertPopup(false)} />
      )}

      {showBonusAlertPopup && (
        <AlertPopup title="Bonus Alert" message={bonusAlertMessage} onClose={() => setShowBonusAlertPopup(false)} />
      )}

      {showReminderAlertPopup && (
        <AlertPopup title="Reminder Alert" message={reminderAlertMessage} onClose={() => setShowReminderAlertPopup(false)} />
      )}

      {showBirthdayAlertPopup && (
        <AlertPopup title="Birthday Alert" message={birthdayAlertMessage} onClose={() => setShowBirthdayAlertPopup(false)} />
      )}

      {showAnniversaryAlertPopup && (
        <AlertPopup title="Anniversary Alert" message={anniversaryAlertMessage} onClose={() => setShowAnniversaryAlertPopup(false)} />
      )}

      {showContractRenewalAlertPopup && (
        <AlertPopup title="Contract Renewal Alert" message={contractRenewalAlertMessage} onClose={() => setShowContractRenewalAlertPopup(false)} />
      )}

      {showShiftChangeAlertPopup && (
        <AlertPopup title="Shift Change Alert" message={shiftChangeAlertMessage} onClose={() => setShowShiftChangeAlertPopup(false)} />
      )}

      {showOvertimeAlertPopup && (
        <AlertPopup title="Overtime Alert" message={overtimeAlertMessage} onClose={() => setShowOvertimeAlertPopup(false)} />
      )}

      {showShortageAlertPopup && (
        <AlertPopup title="Shortage Alert" message={shortageAlertMessage} onClose={() => setShowShortageAlertPopup(false)} />
      )}

      {showLowBalanceAlertPopup && (
        <AlertPopup title="Low Balance Alert" message={lowBalanceAlertMessage} onClose={() => setShowLowBalanceAlertPopup(false)} />
      )}

      {showPaymentOverdueAlertPopup && (
        <AlertPopup title="Payment Overdue Alert" message={paymentOverdueAlertMessage} onClose={() => setShowPaymentOverdueAlertPopup(false)} />
      )}

      {showScheduleChangeAlertPopup && (
        <AlertPopup title="Schedule Change Alert" message={scheduleChangeAlertMessage} onClose={() => setShowScheduleChangeAlertPopup(false)} />
      )}

      {showCustomAlertPopup && (
        <AlertPopup title="Custom Alert" message={customAlertMessage} onClose={() => setShowCustomAlertPopup(false)} />
      )}

      <div className="person-card">
        <div className="person-header detail-title">
          <h3>Name: {person.name}</h3>
          <span className="frequency-badge">{formatWorkType(person.worktype)}</span>
        </div>

        <div className="person-details">
          <p><strong>Phone:</strong> {person.contact || 'N/A'}</p>
          <p><strong>Age:</strong> {person.age || 'N/A'}</p>
          <p><strong>Gender:</strong> {person.gender || 'N/A'}</p>
          <p><strong>Service:</strong> {person.service || 'N/A'}</p>
          <p><strong>Work Type:</strong> {formatWorkType(person.worktype)}</p>
          {getServiceKind(person.service) === 'hourly' && <p><strong>Price Per Hour:</strong> PKR {person.pricePerHour || 500}</p>}
          {getServiceKind(person.service) === 'milk' && <p><strong>Price Per Quantity/Kg:</strong> PKR {person.pricePerQuantity || 200}</p>}
          {/* {person.paperPrice && <p><strong>Paper Price:</strong> PKR {person.paperPrice}</p>} */}
          {person.worktype === 'daily' && (
            <p><strong>Start Time:</strong> {person.starttime || 'N/A'}</p>
          )}
          {person.worktype === 'daily' && (
            <p><strong>End Time:</strong> {person.endtime || 'N/A'}</p>
          )}
        </div>

        {(person.worktype === 'weekly' || person.worktype === 'monthlyDays') && person.daysWithTime && (
          <div className="timing-section">
            <strong>Scheduled Days & Times</strong>
            <div className="schedule-list">
              {Object.entries(person.daysWithTime).map(([day, time]) => (
                <p key={day}><strong>{day}:</strong> {time?.starttime || 'N/A'} to {time?.endtime || 'N/A'}</p>
              ))}
            </div>
          </div>
        )}

        {(person.worktype === 'monthly' || person.worktype === 'monthlyDays') && person.datesWithTime && (
          <div className="timing-section">
            <strong>Scheduled Dates & Times</strong>
            <div className="schedule-list">
              {Object.entries(person.datesWithTime).map(([date, time]) => (
                <p key={date}><strong>Date {date}:</strong> {time?.starttime || 'N/A'} to {time?.endtime || 'N/A'}</p>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="calendar-card">
        <div className="calendar-header">
          <button className="calendar-nav" type="button" onClick={goToPrevMonth}>{'<'}</button>
          <div className="calendar-title">{monthName} {yearNumber}</div>
          <button className="calendar-nav" type="button" onClick={goToNextMonth}>{'>'}</button>
        </div>

        <div className="calendar-grid">
          {weekdayNames.slice(0, 7).map((weekday) => (
            <div key={weekday} className="calendar-weekday">{weekday.slice(0, 3)}</div>
          ))}
          {Array.from({ length: new Date(yearNumber, dateForCalendar.getMonth(), 1).getDay() }).map((_, index) => (
            <div key={`blank-${index}`} className="calendar-day empty" />
          ))}
          {monthDays.map((day) => {
            const record = attendanceMap[day];
            const isSelected = selectedDate.endsWith(String(day).padStart(2, '0'));
            const isExtraPresent = record && Number(record.is_extra || 0) === 1 && record.status === 'present';
            return (
              <button
                key={day}
                type="button"
                className={`calendar-day ${isExtraPresent ? 'calendar-extra' : (record ? (record.status === 'present' ? 'calendar-present' : 'calendar-absent') : '')} ${isSelected ? 'calendar-selected' : ''}`}
                onClick={() => handleDaySelect(day)}
              >
          
                {day}
              </button>
            );
          })}
        </div>
      </div>

      <div className="earnings-card">
        <div className="earnings-row">
          <span>Fixed Salary</span>
          <strong>{formatCurrency(calculateFixedSalary(person))}</strong>
        </div>
        {/* <div className="earnings-row">
          <span>Present Days</span>
          <strong>{attendanceCounts.present}</strong>
        </div> */}
        {/* <div className="earnings-row">
          <span>Absent Days</span>
          <strong>{attendanceCounts.absent}</strong>
        </div> */}
      </div>

      <div className="earnings-card">
        <div className="earnings-row">
          <span>Total Earnings This Month</span>
          <strong>{formatCurrency(monthlyTotalEarnings)}</strong>
        </div>
        {monthlyPenalty > 0 && (
          <div className="earnings-row">
            <span>Absent Penalty (3rd miss)</span>
            <strong>-{formatCurrency(monthlyPenalty)}</strong>
          </div>
        )}


{/* 
        <div className="earnings-row">
          <span>Total Salary After Penalty</span>
          <strong>{formatCurrency(totalSalary)}</strong>
        </div> */}

        {monthlyExtra > 0 && (
          <div className="earnings-row">
            <span>Bonus performance</span>
            <strong>{formatCurrency(Number(monthlyExtra || 0))}</strong>
          </div>
        )}

{/* <div className="earnings-row">
          <span>Half Leave Amount </span>
          <strong>{bonusDetail ? formatCurrency(Number(bonusDetail.amount || 0)) : formatCurrency(0)}</strong>
        </div> */}
        {/* {bonusDetail && bonusDetail.label && (
          <div className="earnings-row" style={{ fontSize: 12, color: '#666' }}>
            <span>Bonus Detail</span>
            <em>{bonusDetail.label}</em>
          </div>
        )} */}



        <div className="earnings-row"> 
          <span>Paid Salary (this month)</span>
          <strong>{formatCurrency(effectivePaidSalary)}</strong>
        </div>

        <div className="earnings-row" style={effectivePreviousMonthDue > 0 ? { backgroundColor: '#fff3cd', fontWeight: 'bold' } : {}}>
          <span>Remaining Salary (this month)</span>
          <strong>{formatCurrency(Math.max(0, effectiveRemaining + effectivePreviousMonthDue))}</strong>
        </div>

        <div className="earnings-row">
          <span>Remaining for Next Month</span>
          <strong>{formatCurrency(Math.max(0, nextMonthRemaining))}</strong>
        </div>

        {/* <div className="earnings-row">
          <span>Owed (Prev + Current)</span>
          <strong>{formatCurrency(effectiveOwed)}</strong>
        </div>
        */} 


        <div className="earnings-row">
          <span>Final Current Earning (after this month installment deduction)</span>
          <strong>{formatCurrency(finalCurrentEarning)}</strong>
        </div>
        {/* <div className="earnings-row">
          <span>Advance Loan Balance</span>
          <strong>{formatCurrency(loanBalance)}</strong>
        </div> */}
        {/* <div className="earnings-row">
          <span>Total Loan Paid</span>
          <strong>{formatCurrency(totalLoanPaid)}</strong>
        </div> */}
      </div>

      <form className="salary-payment-card" onSubmit={handleSalaryPayment}>
        <h4>Pay Salary</h4>
        <div className="salary-payment-row">
          <input
            type="number"
            min="0"
            step="0.01"
            value={paymentAmount}
            onChange={(e) => setPaymentAmount(e.target.value)}
            placeholder="Enter amount"
          />
          <button type="submit">Pay Salary</button>
          <button type="button" onClick={handlePayAllOwed} style={{ marginLeft: 8 }}>Pay All Owed</button>
          <label style={{ marginLeft: 8, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={autoDeductLoanFromSalary}
              onChange={(e) => setAutoDeductLoanFromSalary(e.target.checked)}
            />
            Deduct loan with salary
          </label>
          
          {/* <button type="button" className="btn-carry" onClick={handleCarryExtraToNextMonth}>
            Carry Extra Amount
          </button>  */}
        </div>
        <p style={{ margin: '6px 0 0', fontSize: 12, color: '#666' }}>
          You can make more than one payment.
        </p>
        {salaryMessage && <p className="salary-message">{salaryMessage}</p>}
      </form>

      <div className="loan-summary-section">
        <h4>Loan Schedules</h4>
        {loanSchedules.length > 0 ? loanSchedules.map((loan) => (
          <div key={loan.id} className="loan-summary-item">
            <div className="person-header">
              <strong>{loan.frequency === 'one-time' ? 'Direct Loan' : 'Installment Loan'}</strong>
              <span>{loan.status}</span>
            </div>
            <p>Total: PKR {Number(loan.total_amount || 0).toFixed(0)} | Total This : PKR {Number(loan.remaining_balance || 0).toFixed(0)}</p>
            {loan.installments.map((installment) => (
              <div key={installment.id} className="loan-installment-row">
                {editedInstallments[installment.id] ? (
                  <>
                    <input
                      type="date"
                      value={editedInstallments[installment.id].dueDate || installment.due_date}
                      onChange={(e) => handleEditInstallmentChange(installment.id, 'dueDate', e.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editedInstallments[installment.id].amount ?? installment.amount}
                      onChange={(e) => handleEditInstallmentChange(installment.id, 'amount', e.target.value)}
                    />
                    <button type="button" onClick={() => handleSaveInstallment(installment)}>Save</button>
                    <button type="button" onClick={() => setEditedInstallments((current) => {
                      const next = { ...current };
                      delete next[installment.id];
                      return next;
                    })}>Cancel</button>
                  </>
                ) : (
                  <>
                    <span>{formatDateShort(installment.due_date)} - PKR {Number(installment.amount || 0).toFixed(0)} ({installment.status})</span>
                    <button type="button" onClick={() => setEditedInstallments((current) => ({
                      ...current,
                      [installment.id]: { amount: installment.amount, dueDate: installment.due_date }
                    }))}>Edit</button>
                    {installment.status !== 'paid' && (
                      <button type="button" onClick={() => handlePayInstallment(loan, installment)}>Pay Installment</button>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )) : (
          <p>No loan schedules yet.</p>
        )}
      </div>

      <div className="attendance-summary">
        <h4>Selected Date</h4>
        {todayRecord ? (
          <>
            <p><strong>Status:</strong> {todayRecord.status}</p>
            <p><strong>Time In:</strong> {todayRecord.time_in || 'N/A'}</p>
            <p><strong>Time Out:</strong> {todayRecord.time_out || 'N/A'}</p>
            {todayRecord.quantity != null && <p><strong>Quantity:</strong> {todayRecord.quantity}</p>}
            {todayRecord.paper && (() => {
              try {
                const p = JSON.parse(todayRecord.paper);
                return <p><strong>Paper:</strong> {p.name} — PKR {p.price}</p>;
              } catch (e) {
                return <p><strong>Paper:</strong> {todayRecord.paper}</p>;
              }
            })()}
            {todayRecord && todayRecord.status === 'present' && Number(todayRecord.is_extra || 0) === 1 && todayRecord.extra_amount != null && Number(todayRecord.extra_amount) > 0 && (
              <p><strong>Extra Amount:</strong> PKR {Number(todayRecord.extra_amount).toFixed(2)}</p>
            )}
          </>
        ) : (
          <p>No attendance record for this date.</p>
        )}
      </div>

      <div className="attendance-summary">
        <h4>Payment History</h4>
        {currentMonthPaymentHistory && currentMonthPaymentHistory.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '380px', overflowY: 'auto' }}>
            <div>
              <h5>Salary Payments</h5>
              {currentMonthSalaryPayments.length > 0 ? (
                currentMonthSalaryPayments.map((payment, index) => (
                  <div key={payment.id || index} style={{ padding: '8px', backgroundColor: '#f0f0f0', borderRadius: '4px', fontSize: '13px', marginBottom: '8px' }}>
                    <p style={{ margin: '2px 0' }}>
                      <strong>{formatCurrency(payment.amount)}</strong> - {formatDateShort(payment.payment_date)}
                    </p>
                    <p style={{ margin: '2px 0', color: '#666', fontSize: '12px' }}>
                      {payment.notes || 'Salary payment'}
                    </p>
                  </div>
                ))
              ) : (
                <p style={{ margin: '4px 0' }}>No salary payments in {monthName}.</p>
              )}
            </div>

            <div>
              <h5>Installment / Loan Payments</h5>
              {currentMonthInstallmentPayments.length > 0 ? (
                currentMonthInstallmentPayments.map((payment, index) => (
                  <div key={payment.id || index} style={{ padding: '8px', backgroundColor: '#f0f0f0', borderRadius: '4px', fontSize: '13px', marginBottom: '8px' }}>
                    <p style={{ margin: '2px 0' }}>
                      <strong>{formatCurrency(payment.amount)}</strong> - {formatDateShort(payment.payment_date)}
                    </p>
                    <p style={{ margin: '2px 0', color: '#666', fontSize: '12px' }}>
                      {payment.notes || 'Loan installment payment'}
                    </p>
                  </div>
                ))
              ) : (
                <p style={{ margin: '4px 0' }}>No installment or loan payments in {monthName}.</p>
              )}
            </div>

            <div>
              <h5>Carry-over / Other Payments</h5>
              {currentMonthCarryOverPayments.length > 0 ? (
                currentMonthCarryOverPayments.map((payment, index) => (
                  <div key={payment.id || index} style={{ padding: '8px', backgroundColor: '#f0f0f0', borderRadius: '4px', fontSize: '13px', marginBottom: '8px' }}>
                    <p style={{ margin: '2px 0' }}>
                      <strong>{formatCurrency(payment.amount)}</strong> - {formatDateShort(payment.payment_date)}
                    </p>
                    <p style={{ margin: '2px 0', color: '#666', fontSize: '12px' }}>
                      {payment.notes || 'Other payment'}
                    </p>
                  </div>
                ))
              ) : (
                <p style={{ margin: '4px 0' }}>No carry-over payments in {monthName}.</p>
              )}
            </div>
          </div>
        ) : (
          <p>No payment history for {monthName} {yearNumber}.</p>
        )}
      </div>
    </div>
  );
}
