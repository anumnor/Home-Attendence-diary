import { getPayableHours, getAbsentFinePenalty, getSupportedFineModes, getSupportedBonusModes, getBonusAmount, getBonusAmountForMonth, getBonusDetailForMonth, getBonusAmountForDate, getBonusDetailForDate, allocateSalaryPayment, getMonthPaymentTotal, calculateNextUnpaidBalance, calculateRemainingSalaryAfterExtra, calculateNextMonthRemaining, calculateAttendanceAmount, getSalaryAlertEnabled, getInstallmentAlertEnabled, setGlobalPopupOnly, isPopupGloballyEnabled, setStoredPersonPopupRules, setPopupRuleForPerson, setPopupRuleForIdAndMode, setPopupRuleForIds, getPopupRuleForPerson, shouldShowPopup, validateLoanAmount } from './dynamic';

describe('getPayableHours', () => {
  it('caps hours to the scheduled value when the limit flag is enabled', () => {
    expect(getPayableHours(8, 6)).toBe(6);
  });

  it('returns the actual hours when there is no schedule', () => {
    expect(getPayableHours(8, 0)).toBe(8);
  });
});

describe('calculateAttendanceAmount', () => {
  it('calculates milk salary from quantity using the default rate when no explicit price is stored', () => {
    expect(calculateAttendanceAmount({ service: 'MilkMan', pricePerQuantity: '' }, { status: 'present', quantity: 4 })).toBe(800);
  });

  it('uses a record-level milk rate override when provided', () => {
    expect(calculateAttendanceAmount({ service: 'MilkMan', pricePerQuantity: 150 }, { status: 'present', quantity: 4, pricePerQuantity: 180 })).toBe(720);
  });

  it('uses a fixed once-visit amount for without-mode workers', () => {
    expect(calculateAttendanceAmount(
      { service: 'Physiotherapist', worktype: 'onceVisit', onceVisitMode: 'without', pricePerQuantity: 1000 },
      { status: 'present', pricePerQuantity: 1200 }
    )).toBe(1200);
  });
});

describe('validateLoanAmount', () => {
  it('allows amounts up to the fixed loan limit', () => {
    expect(validateLoanAmount(5000, null, { mode: 'fixed', fixedAmount: 10000 })).toEqual({
      allowed: true,
      limit: 10000,
      message: '',
    });
  });

  it('blocks amounts above a 3x salary cap', () => {
    expect(validateLoanAmount(40000, { fixedSalary: 10000 }, { mode: 'salary3x' })).toEqual({
      allowed: false,
      limit: 30000,
      message: 'Loan amount cannot exceed 30000.',
    });
  });
});

describe('getPopupRuleForPerson', () => {
  it('returns the stored popup rule for a specific worker and mode', () => {
    setStoredPersonPopupRules(2, { fine: { enabled: 1, reminderDays: 0, conditions: [{ field: 'absentCount', op: '>', value: 0 }] } });

    expect(getPopupRuleForPerson('fine', 2)).toEqual({
      enabled: 1,
      reminderDays: 0,
      conditions: [{ field: 'absentCount', op: '>', value: 0 }],
    });
  });

  it('persists a popup rule change immediately for a person and mode', () => {
    const saved = setPopupRuleForPerson(7, 'lowBalance', { enabled: 1, reminderDays: 0, conditions: [{ field: 'balance', op: '<', value: 100 }] });

    expect(saved).toBe(true);
    expect(getPopupRuleForPerson('lowBalance', 7)).toEqual({
      enabled: 1,
      reminderDays: 0,
      conditions: [{ field: 'balance', op: '<', value: 100 }],
    });
  });

  it('moves a popup rule assignment to the new id and removes the stale old entry', () => {
    setPopupRuleForPerson(21, 'lowBalance', { enabled: 1, reminderDays: 0, conditions: [{ field: 'balance', op: '<', value: 100 }] });
    const saved = setPopupRuleForIdAndMode(22, 'lowBalance', { enabled: 1, reminderDays: 0, conditions: [{ field: 'balance', op: '<', value: 100 }] });

    expect(saved).toBe(true);
    expect(getPopupRuleForPerson('lowBalance', 21)).toBeNull();
    expect(getPopupRuleForPerson('lowBalance', 22)).toEqual({
      enabled: 1,
      reminderDays: 0,
      conditions: [{ field: 'balance', op: '<', value: 100 }],
    });
  });

  it('does not auto-trigger a popup rule when it has no conditions', () => {
    expect(shouldShowPopup({ enabled: 1, conditions: [] }, {})).toBe(false);
  });

  it('applies default popup action metadata for the wired sample modes', () => {
    const rule = getPopupRuleForPerson('birthday', 11);

    expect(rule).toMatchObject({
      enabled: 1,
      reminderDays: 0,
      actions: ['view'],
      allowSnooze: 1,
    });
  });
});

describe('getAbsentFinePenalty', () => {
  it('uses the worker-specific threshold rule directly when one exists', () => {
    expect(getAbsentFinePenalty({
      absentCount: 3,
      threshold: 3,
      enabled: true,
      mode: 'threshold',
      workerId: 3,
    })).toBe(300);

    expect(getAbsentFinePenalty({
      absentCount: 1,
      threshold: 3,
      enabled: true,
      mode: 'threshold',
      workerId: 3,
    })).toBe(0);
  });

  it('uses the worker-specific per-day rule directly when one exists', () => {
    expect(getAbsentFinePenalty({
      absentCount: 2,
      enabled: true,
      mode: 'threshold',
      workerId: 1,
    })).toBe(200);
  });

  it('supports weekly, monthly, and fixed fine modes', () => {
    expect(getAbsentFinePenalty({
      absentCount: 1,
      enabled: true,
      mode: 'weekly',
      workerId: 5,
    })).toBe(100);

    expect(getAbsentFinePenalty({
      absentCount: 1,
      enabled: true,
      mode: 'monthly',
      workerId: 11,
    })).toBe(500);

    expect(getAbsentFinePenalty({
      absentCount: 5,
      enabled: true,
      mode: 'fixed',
      workerId: 12,
    })).toBe(750);
  });
});

describe('getSupportedFineModes', () => {
  it('returns all supported fine modes', () => {
    expect(getSupportedFineModes()).toEqual(['disabled', 'per_day', 'threshold', 'weekly', 'monthly', 'fixed']);
  });
});

describe('getBonusAmount', () => {
  it('adds bonus when the global no-absence rule applies', () => {
    expect(getBonusAmount({ absentCount: 0, presentCount: 20 })).toBe(500);
  });

  it('does not add bonus if there is any absence', () => {
    expect(getBonusAmount({ absentCount: 1, presentCount: 20 })).toBe(0);
  });

  it('uses the worker-specific bonus rule when one exists', () => {
    expect(getBonusAmount({ absentCount: 0, presentCount: 10, workerId: 3 })).toBe(1000);
  });

  it('supports a custom bonus amount for worker 99', () => {
    expect(getBonusAmount({ absentCount: 0, presentCount: 3, workerId: 99, perDaySalary: 100 })).toBe(78);
  });

  it('pays a fixed custom bonus when attendance reaches 90 percent', () => {
    expect(getBonusAmount({ absentCount: 1, presentCount: 9, workerId: 1, perDaySalary: 100 })).toBe(1000);
  });
});

describe('getBonusAmountForMonth', () => {
  it('uses the worker monthly override amount when configured', () => {
    expect(getBonusAmountForMonth({ absentCount: 1, presentCount: 10, workerId: 88, monthKey: '2026-08' })).toBe(700);
  });

  it('falls back to normal bonus calculation when no override exists', () => {
    expect(getBonusAmountForMonth({ absentCount: 0, presentCount: 20, workerId: 88, monthKey: '2026-09' })).toBe(500);
  });
});

describe('getBonusDetailForMonth', () => {
  it('returns override detail for worker 88 in August', () => {
    expect(getBonusDetailForMonth({ absentCount: 1, presentCount: 10, workerId: 88, monthKey: '2026-08' })).toEqual({
      amount: 700,
      mode: 'override',
      label: 'Override bonus: August override bonus for worker 88',
    });
  });

  it('falls back to normal bonus detail when no override exists', () => {
    const detail = getBonusDetailForMonth({ absentCount: 0, presentCount: 20, workerId: 88, monthKey: '2026-09' });
    expect(detail.amount).toBe(500);
    expect(detail.mode).not.toBe('override');
  });
});

describe('getBonusAmountForDate', () => {
  it('uses the worker date override amount when configured', () => {
    expect(getBonusAmountForDate({ absentCount: 1, presentCount: 10, workerId: 88, dateKey: '2026-08-15' })).toBe(850);
  });

  it('falls back to month override when date override is not configured for that day', () => {
    expect(getBonusAmountForDate({ absentCount: 1, presentCount: 10, workerId: 88, dateKey: '2026-08-16', monthKey: '2026-08' })).toBe(700);
  });
});

describe('getBonusDetailForDate', () => {
  it('returns override detail for worker 88 on a special date', () => {
    expect(getBonusDetailForDate({ absentCount: 1, presentCount: 10, workerId: 88, dateKey: '2026-08-15' })).toEqual({
      amount: 850,
      mode: 'override',
      label: 'Override bonus: Special date override bonus for worker 88',
    });
  });
});

describe('getSupportedBonusModes', () => {
  it('returns all supported bonus modes', () => {
    expect(getSupportedBonusModes()).toEqual(['disabled', 'fixed', 'custom', 'custom90', 'per_day', 'threshold', 'weekly', 'monthly', 'no_absent', 'percentage', 'tiered', 'daily_cap', 'monthly_cap', 'grace', 'hybrid', 'fixed_then_per_day', 'points']);
  });
});

describe('allocateSalaryPayment', () => {
  it('uses carried extra amount before applying payment to current month due', () => {
    const result = allocateSalaryPayment({
      amount: 5000,
      currentDue: 3000,
      previousDue: 1000,
      carriedCredit: 2000,
    });

    expect(result.usedCredit).toBe(2000);
    expect(result.payToPrevious).toBe(1000);
    expect(result.payToCurrent).toBe(2000);
    expect(result.extra).toBe(0);
  });

  it('applies any remaining payment to the current month after clearing the previous balance', () => {
    const result = allocateSalaryPayment({
      amount: 4000,
      currentDue: 3000,
      previousDue: 2000,
    });

    expect(result.payToPrevious).toBe(2000);
    expect(result.payToCurrent).toBe(2000);
    expect(result.extra).toBe(0);
  });
});

describe('getMonthPaymentTotal', () => {
  it('only counts salary payments for the selected month and ignores loan and carry-over entries', () => {
    const payments = [
      { payment_date: '2025-07-10', payment_type: 'direct', amount: 4000 },
      { payment_date: '2025-07-15', payment_type: 'carry-over', amount: 1000 },
      { payment_date: '2025-07-16', payment_type: 'loan', amount: 500 },
      { payment_date: '2025-08-01', payment_type: 'direct', amount: 2000 },
    ];

    expect(getMonthPaymentTotal(payments, '2025-07')).toBe(4000);
  });

describe('global popup overrides', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('forces the salary popup enabled and installment disabled', () => {
    setGlobalPopupOnly('salary');
    expect(getSalaryAlertEnabled()).toBe(true);
    expect(getInstallmentAlertEnabled()).toBe(false);
  });

  it('lets a person-specific installment rule override the global salary-only setting', () => {
    setGlobalPopupOnly('salary');
    setStoredPersonPopupRules(1, { installment: { enabled: 1 } });

    expect(getInstallmentAlertEnabled(1)).toBe(true);
    expect(getSalaryAlertEnabled(1)).toBe(false);
  });

  it('disables salary for worker 21 when their stored rule turns salary off', () => {
    setStoredPersonPopupRules(21, { salary: { enabled: 0 } });

    expect(getSalaryAlertEnabled(21)).toBe(false);
    expect(getInstallmentAlertEnabled(21)).toBe(false);
  });

  it('enables only installment for worker 22 when their stored rule contains installment only', () => {
    setStoredPersonPopupRules(22, { installment: { enabled: 1 } });

    expect(getInstallmentAlertEnabled(22)).toBe(true);
    expect(getSalaryAlertEnabled(22)).toBe(false);
  });

  it('disables salary for a worker with only a person-specific installment rule even without a global override', () => {
    setStoredPersonPopupRules(1, { installment: { enabled: 1 } });

    expect(getInstallmentAlertEnabled(1)).toBe(true);
    expect(getSalaryAlertEnabled(1)).toBe(false);
  });

  it('lets a person-specific salary rule disable salary even when it is globally enabled', () => {
    setGlobalPopupOnly('salary');
    setStoredPersonPopupRules(1, { salary: { enabled: 0 } });

    expect(getSalaryAlertEnabled(1)).toBe(false);
    expect(getInstallmentAlertEnabled(1)).toBe(false);
  });

  it('returns null for unsupported global popup keys', () => {
    expect(isPopupGloballyEnabled('unsupported')).toBe(null);
  });
});

  it('uses the current-month portion from the payment note when a payment covered both previous and current balances', () => {
    const payments = [
      { payment_date: '2025-07-10', payment_type: 'direct', amount: 8000, notes: 'current_month: 2500 | previous_month: 5500' },
    ];

    expect(getMonthPaymentTotal(payments, '2025-07')).toBe(2500);
  });
});

describe('calculateNextUnpaidBalance', () => {
  it('keeps the leftover balance from previous dues and the current month due when payment is partial', () => {
    expect(calculateNextUnpaidBalance({
      previousDue: 3000,
      currentDue: 5000,
      payToPrevious: 2000,
      payToCurrent: 3000,
    })).toBe(3000);
  });
});

describe('calculateRemainingSalaryAfterExtra', () => {
  it('subtracts extra payments from the remaining salary balance', () => {
    expect(calculateRemainingSalaryAfterExtra({
      totalSalary: 10000,
      paidSalary: 4000,
      currentMonthLoanPaid: 1000,
      extraPayment: 2000,
    })).toBe(3000);
  });
});

describe('calculateNextMonthRemaining', () => {
  it('carries forward the unpaid amount to the next month when the current month payment is short', () => {
    expect(calculateNextMonthRemaining({
      currentMonthDue: 8000,
      paidThisMonth: 5000,
      loanDeductionThisMonth: 0,
    })).toBe(3000);
  });
});
