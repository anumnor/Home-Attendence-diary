const FALLBACK_POPUP_RULES = {
  salary: { enabled: 1, reminderDays: 1, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  installment: { enabled: 1, reminderDays: 1, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['pay','view'] },
  fine: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  bonus: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  attendance: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  paymentDue: { enabled: 1, reminderDays: 2, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['pay','view'] },
  loanDue: { enabled: 1, reminderDays: 2, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['pay','view'] },
  reminder: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['dismiss'] },
  adminNotice: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 10, allowSnooze: 0, actions: ['acknowledge'] },
  maintenance: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  birthday: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  anniversary: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  contractRenewal: { enabled: 1, reminderDays: 30, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  shiftChange: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  overtime: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  shortage: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  lowBalance: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['topup','view'] },
  paymentOverdue: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['pay','view'] },
  scheduleChange: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  custom: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view','customAction'] },
};

let DEFAULT_POPUP_RULES = null;

export function getLoanAmountLimit(selectedPerson = null, options = {}) {
  const mode = options.mode || 'none';

  if (mode === 'fixed') {
    const fixedAmount = Number(options.fixedAmount || 0);
    return Number.isFinite(fixedAmount) && fixedAmount > 0 ? fixedAmount : 0;
  }

  if (mode === 'salary3x') {
    const salary = Number(selectedPerson?.fixedSalary ?? selectedPerson?.totalSalary ?? selectedPerson?.salaryCredit ?? 0);
    return Number.isFinite(salary) && salary > 0 ? salary * 3 : 0;
  }

  return null;
}

export function validateLoanAmount(amount, selectedPerson = null, options = {}) {
  const numericAmount = Number(amount);
  const limit = getLoanAmountLimit(selectedPerson, options);

  if (limit === null) {
    return { allowed: true, limit: null, message: '' };
  }

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return { allowed: false, limit, message: 'Enter a valid loan amount.' };
  }

  if (limit <= 0) {
    return { allowed: false, limit, message: 'This worker does not have a valid salary for the selected loan limit.' };
  }

  if (numericAmount > limit) {
    return { allowed: false, limit, message: `Loan amount cannot exceed ${limit.toFixed(0)}.` };
  }

  return { allowed: true, limit, message: '' };
}

export function setGlobalPopupOnly(popupKey) {
  if (!popupKey) return false;
  const modes = SUPPORTED_POPUP_MODES || [];
  const map = {};
  modes.forEach(m => { map[m] = m === popupKey ? 1 : 0; });
  return writeGlobalPopupOverrides(map);

}

export function createPopupRuleWithConditions(popupKey, conditions = [], options = {}) {
  const popupDefaults = DEFAULT_POPUP_RULES || FALLBACK_POPUP_RULES;

  return {
    enabled: options.enabled === undefined ? 1 : options.enabled,
    reminderDays: Number(options.reminderDays || 0),
    autoDismissSeconds: Number(options.autoDismissSeconds || 0),
    allowSnooze: options.allowSnooze === undefined ? 1 : options.allowSnooze,
    actions: options.actions || popupDefaults[popupKey]?.actions || ['view'],
    conditions: Array.isArray(conditions) ? conditions : [conditions],
  };
}







// Core feature toggles and global controls for salary, attendance, and fines.
const DEDUCT_LOAN_FROM_SALARY = 1;
const LIMIT_NORMAL_ATTENDANCE_TO_SCHEDULED_HOURS = 1;
// Global absence fine toggle and default fine settings.
const ABSENT_FINE_ENABLED = 0;
const ABSENT_FINE_MODE = 'threshold'; // disabled | per_day | threshold | weekly | monthly | fixed
const ABSENT_FINE_THRESHOLD = 3;
const ABSENT_FINE_AMOUNT = 0;
const ABSENT_FINE_PER_DAY = 0;

// Global popup alert toggles for salary and installments.
const SALARY_ALERT_ENABLED = 1; // 1 = enabled, 0 = disabled (default: off until explicitly enabled)
const INSTALLMENT_ALERT_ENABLED = 1; // 1 = enabled, 0 = disabled

// Additional absence and fine configuration.
const MONTHLY_FIXED_ABSENT_FINE = 1000;
const APPLY_FINE_ONLY_ON_UNPAID_ABSENCE = true;
const APPLY_FINE_ONLY_ON_SCHEDULED_DAYS = true;

// Base fallback bonus rule used when no worker-specific bonus rule is defined.
const GLOBAL_BONUS_RULE = {
  enabled:true,
  mode: 'no_absent',
  amount: 90,
  threshold: 0,
};

// Sample popup configuration for demonstrating 21 different popup modes.
const TWENTY_ONE_POPUP_POSSIBILITIES = [
  { id: 1, mode: 'salary', rule: createPopupRuleWithConditions('salary', [], { enabled: 0, reminderDays: 0 }) },
  { id: 1, mode: 'installment', rule: createPopupRuleWithConditions('installment', [{ field: 'hasInstallment', op: '===', value: true }], { enabled: 0, reminderDays: 2 }) },
  { id: 22, mode: 'fine', rule: createPopupRuleWithConditions('fine', [{ field: 'absentCount', op: '>', value: 0 }], { enabled: 1, reminderDays: 0 }) },
  { id: 211, mode: 'bonus', rule: createPopupRuleWithConditions('bonus', [{ field: 'performanceRating', op: '>', value: 3 }], { enabled: 1, reminderDays: 0 }) },
  { id: 221, mode: 'attendance', rule: createPopupRuleWithConditions('attendance', [{ field: 'attendanceMissed', op: '>=', value: 0 }], { enabled: 1, reminderDays: 0 }) },
   { id: 213, mode: 'birthday', rule: createPopupRuleWithConditions('birthday', [{ field: 'isBirthday', op: '===', value: true }], { enabled: 1, reminderDays: 0 }) },
  { id: 211, mode: 'anniversary', rule: createPopupRuleWithConditions('anniversary', [{ field: 'isAnniversary', op: '===', value: true }], { enabled: 1, reminderDays: 0 }) },
  { id: 22, mode: 'contractRenewal', rule: createPopupRuleWithConditions('contractRenewal', [{ field: 'contractExpiresInDays', op: '<=', value: 30 }], { enabled: 1, reminderDays: 30 }) },
  { id: 2, mode: 'shiftChange', rule: createPopupRuleWithConditions('shiftChange', [{ field: 'shiftChanged', op: '===', value: true }], { enabled: 1, reminderDays: 0 }) },
  { id: 24, mode: 'overtime', rule: createPopupRuleWithConditions('overtime', [{ field: 'overtimeHours', op: '>', value: 0 }], { enabled: 1, reminderDays: 0 }) },
  { id: 214, mode: 'shortage', rule: createPopupRuleWithConditions('shortage', [{ field: 'stockShortage', op: '===', value: true }], { enabled: 1, reminderDays: 0 }) },
  { id: 221, mode: 'lowBalance', rule: createPopupRuleWithConditions('lowBalance', [{ field: 'balance', op: '<', value: 100 }], { enabled: 1, reminderDays: 0 }) },
  { id: 2123, mode: 'paymentOverdue', rule: createPopupRuleWithConditions('paymentOverdue', [{ field: 'overdueDays', op: '>', value: 0 }], { enabled: 1, reminderDays: 0 }) },
  { id: 212, mode: 'scheduleChange', rule: createPopupRuleWithConditions('scheduleChange', [{ field: 'scheduleChanged', op: '===', value: true }], { enabled: 1, reminderDays: 0 }) },
  { id: 2, mode: 'custom', rule: createPopupRuleWithConditions('custom', [{ field: 'customFlag', op: '===', value: true }], { enabled: 1, reminderDays: 0 }) },
];



// Worker-specific bonus rules. Each keyed entry defines how a specific worker's bonus is calculated.
const WORKER_BONUS_RULES = {
  141: { enabled: false, mode: 'disabled' },
  7: { enabled: true, mode: 'fixed', amount: 350 },
  111: { enabled: true, mode: 'fixed', amount: 1000 },
  21: { enabled: true, mode: 'per_day', amount: 50 },
  12: { enabled: true, mode: 'percentage', percentage: 10 }, // 10% of per-day salary per present day
  11: {
    enabled: true,
    mode: 'tiered',
    tiers: [
      { threshold: 3, amount: 50 },
      { threshold: 2, amount: 150 },
      { threshold: 1, amount: 400 },
    ],
  },
  101: { enabled: true, mode: 'daily_cap', amount:400, dailyCap: 100 },
  161: { enabled: true, mode: 'monthly_cap', amount: 20, monthlyCap: 200 },
  22: { enabled: true, mode: 'grace', amount: 800, graceDays: 2 },
  141: { enabled: true, mode: 'weekly', amount: 100 },
  12: { enabled: true, mode: 'monthly', amount: 500 },
  142: { enabled: true, mode: 'hybrid', hybridBase: 100, hybridPerDay: 20 },
  161: { enabled: true, mode: 'fixed_then_per_day', fixedAmount: 5, fixedFirstN: 2, perDayAmount: 10 },
  181: { enabled: true, mode: 'points', pointsPerPresent: 1, pointValue: 5 },
  151: { enabled: true, mode: 'threshold', threshold: 15, amount: 800 },
  161: { enabled: true, mode: 'per_day', amount: 75 },
  929: { enabled: true, mode: 'custom', customAmount: 78 },
212: { enabled: true, mode: 'fixed', amount: 800 },
  12: {
    enabled: true,
    mode: 'fixed',
    amount: 800,
    monthlyOverrides: {
      '2026-07': {
        amount: 900,
        reason: 'July override bonus for worker 22',
      },
    },
  },
  11: {
    enabled: true,
    mode: 'custom',
    customAmount: 780,
    dateOverrides: {
      '2026-07-25': {
        amount: 850,
        reason: 'Special date override bonus for worker 1',
      },
    },
  },
  88: {
    enabled: true,
    monthlyOverrides: {
      '2026-07': {
        amount: 700,
        reason: 'July override bonus for worker 88',
      },
    },
    dateOverrides: {
      '2026-07-25': {
        amount: 850,
        reason: 'Special date override bonus for worker 88',
      },
    },
  },
  // Worker 6969 bonus rule: no default bonus, only special date overrides.
  // If `dateKey` matches a configured override date, he receives a fixed bonus amount.
  // For a 2x yearly salary bonus, set the matching override amount to twice his annual salary.
  2: {
    enabled: true,
    mode: 'fixed',
    amount: 2000, // default bonus amount
    dateOverrides: {
      '29-07-2026': {
        amount: 2111, // replace this with the double salary amount you want to pay
        reason: 'Double salary bonus for 28-07-3036',
      },
    },
    // Leave enabled false so the rule only pays on the date override.
  },
  11: { enabled: true, mode: 'custom90', customAmount: 1000 },
  119: {
    enabled: true,
    mode: 'tiered',
    tiers: [
      { threshold: 1, amount: 20 },
      { threshold: 12, amount: 300 },
    ],
  },
  210: { enabled: true, mode: 'no_absent', amount: 900 },
};


// Worker-specific fine rules. Each key is a worker id and values define the fine calculation behavior.
const WORKER_FINE_RULES = {
  22: { mode: 'per_day', threshold: 0, amount: 1000, perDayAmount: 1000, enabled: true },
  11: { mode: 'threshold', threshold: 0, amount: 100, enabled: true },
  3: { mode: 'per_day', threshold: 1, amount: 150, perDayAmount: 150, enabled: true },
  14: { mode: 'per_day', threshold: 5, amount: 150, perDayAmount: 150, enabled: true },
  5: { mode: 'fixed', amount: 300, fixedAmount: 300, enabled: true },
  6: { mode: 'threshold', threshold: 0, amount: 250, enabled: true },
  7: { mode: 'per_day', threshold: 2, amount: 120, perDayAmount: 120, enabled: true },
  8: { mode: 'weekly', amount: 80, enabled: true, weeklyAmount: 80 },
  9: { mode: 'threshold', threshold: 4, amount: 400, enabled: true },
  10: { mode: 'per_day', threshold: 6, amount: 180, perDayAmount: 180, enabled: true },
  11: { mode: 'monthly', amount: 500, enabled: true, monthlyAmount: 500 },
  12: { mode: 'fixed', amount: 750, enabled: true, fixedAmount: 750 },
  13: { mode: 'per_day', threshold: 3, amount: 90, perDayAmount: 90, enabled: true },
  14: { mode: 'threshold', threshold: 5, amount: 350, enabled: true },
  15: { mode: 'weekly', amount: 110, enabled: true, weeklyAmount: 110 },
  16: { mode: 'disabled', enabled: false },
  17: { mode: 'fixed', amount: 600, fixedAmount: 600, enabled: true },
  18: { mode: 'weekly', amount: 90, enabled: true, weeklyAmount: 90 },
  19: { mode: 'monthly', amount: 450, enabled: true, monthlyAmount: 450 },
  20: { mode: 'threshold', threshold: 2, amount: 120, enabled: true },
  21: { mode: 'percentage', percentage: 10, enabled: true }, // 10% of per-day salary per absence
  1: {mode: 'tiered',
    tiers: [
      { threshold: 0, amount: 10 },
      { threshold: 3, amount: 150 },
      { threshold: 5, amount: 400 },
    ],
    enabled: true,
  },
  23: { mode: 'daily_cap', amount: 200, dailyCap: 150, enabled: true },
  24: { mode: 'monthly_cap', amount: 100, monthlyCap: 500, enabled: true },
  25: { mode: 'grace', amount: 120, graceDays: 2, enabled: true },
  26: { mode: 'late', amount: 30, enabled: true },
  27: { mode: 'hybrid', hybridBase: 100, hybridPerDay: 25, enabled: true },
  28: { mode: 'fixed_then_per_day', fixedAmount: 200, fixedFirstN: 2, perDayAmount: 50, enabled: true },
  29: { mode: 'points', pointsPerAbsence: 2, pointValue: 20, enabled: true },
  30: { mode: 'percentage', percent: 15, enabled: true },
};














// Default popup rules for all supported popup modes.
// These values are used when no per-worker overrides exist.
DEFAULT_POPUP_RULES = {
  salary: { enabled: 1, reminderDays: 1, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  installment: { enabled: 1, reminderDays: 1, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['pay','view'] },
  fine: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  bonus: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  attendance: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  paymentDue: { enabled: 1, reminderDays: 2, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['pay','view'] },
  loanDue: { enabled: 1, reminderDays: 2, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['pay','view'] },
  reminder: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['dismiss'] },
  adminNotice: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 10, allowSnooze: 0, actions: ['acknowledge'] },
  maintenance: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  birthday: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  anniversary: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  contractRenewal: { enabled: 1, reminderDays: 30, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  shiftChange: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  overtime: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['view'] },
  shortage: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  lowBalance: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['topup','view'] },
  paymentOverdue: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 0, actions: ['pay','view'] },
  scheduleChange: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view'] },
  custom: { enabled: 1, reminderDays: 0, conditions: [], autoDismissSeconds: 0, allowSnooze: 1, actions: ['view','customAction'] },
};

const SUPPORTED_POPUP_MODES = Object.keys(DEFAULT_POPUP_RULES);






// Supported fine mode types used by worker fine rule processing.
const SUPPORTED_FINE_MODES = [
  'disabled',
  'per_day',
  'threshold',
  'weekly',
  'monthly',
  'fixed',
  'custom',           // explicit custom amount
  // additional modes
  'percentage',       // fine as percentage of per-day salary
  'tiered',           // tiered amounts based on counts
  'daily_cap',        // per-day fine but capped per day
  'monthly_cap',      // total fine capped per month
  'grace',            // grace days before fines apply
  'late',             // late-arrival based fines
  'hybrid',           // fixed + per-day hybrid
  'fixed_then_per_day', // fixed for first N then per-day afterwards
  'points',           // points system (points -> fine)
];

const SUPPORTED_BONUS_MODES = [
  'disabled',
  'fixed',
  'custom',
  'custom90',
  'per_day',
  'threshold',
  'weekly',
  'monthly',
  'no_absent',
  // additional bonus modes
  'percentage',
  'tiered',
  'daily_cap',
  'monthly_cap',
  'grace',
  'hybrid',
  'fixed_then_per_day',
  'points',
];


export function getSupportedPopupModes() {
  return [...SUPPORTED_POPUP_MODES];
}

export function calculateAttendanceAmount(person = {}, record = {}) {
  if (!record || record.status !== 'present') {
    return 0;
  }

  const service = String(person?.service || '').toLowerCase();
  const serviceKind = service.includes('newspap') || service.includes('newspaper')
    ? 'newspaper'
    : service.includes('milk')
      ? 'milk'
      : 'hourly';

  if (serviceKind === 'newspaper') {
    return Number(person?.paperPrice || person?.paper_price || 0) || 0;
  }

  if (serviceKind === 'milk') {
    const rate = Number(record?.pricePerQuantity ?? person?.pricePerQuantity ?? person?.price_per_quantity ?? 0);
    const pricePerQuantity = rate > 0 ? rate : 200;
    const quantity = Number(record?.quantity ?? 0);
    return Number.isFinite(quantity) && quantity > 0 ? quantity * pricePerQuantity : 0;
  }

  const isFixedOnceVisit = person?.worktype === 'onceVisit' && (person?.onceVisitMode || 'hour') === 'without';
  if (isFixedOnceVisit) {
    const amount = Number(record?.pricePerQuantity ?? person?.pricePerQuantity ?? person?.price_per_quantity ?? 0);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  }

  const pricePerHour = Number(person?.pricePerHour ?? person?.price_per_hour ?? 0);
  if (pricePerHour > 0 && record?.start && record?.end) {
    return Number(pricePerHour);
  }

  return 0;
}

export function getDeductLoanFromSalary() {
  return DEDUCT_LOAN_FROM_SALARY === 1;
}

function getPersonPopupEnabledValue(popupKey, personId) {
  if (!popupKey || personId == null) return null;
  const rules = getStoredPersonPopupRules(personId);
  if (!rules || typeof rules[popupKey] === 'undefined') return null;
  const rawRule = rules[popupKey];
  const enabled = rawRule && typeof rawRule === 'object'
    ? Number(rawRule.enabled || 0)
    : Number(rawRule);
  if (Number.isNaN(enabled)) return null;
  return enabled === 1;
}

function hasStoredPopupRules(personId) {
  if (personId == null) return false;
  const rules = getStoredPersonPopupRules(personId);
  return rules && typeof rules === 'object' && Object.keys(rules).length > 0;
}

export function getSalaryAlertEnabled(personId) {
  const personEnabled = getPersonPopupEnabledValue('salary', personId);
  if (personEnabled !== null) {
    return personEnabled;
  }

  if (hasStoredPopupRules(personId)) {
    return false;
  }

  const globalEnabled = isPopupGloballyEnabled('salary');
  if (globalEnabled !== null) {
    return globalEnabled;
  }

  return SALARY_ALERT_ENABLED === 1;
}

export function getInstallmentAlertEnabled(personId) {
  const personEnabled = getPersonPopupEnabledValue('installment', personId);
  if (personEnabled !== null) {
    return personEnabled;
  }

  if (hasStoredPopupRules(personId)) {
    return false;
  }

  const globalEnabled = isPopupGloballyEnabled('installment');
  if (globalEnabled !== null) {
    return globalEnabled;
  }

  return INSTALLMENT_ALERT_ENABLED === 1;
}

export function getLimitNormalAttendanceToScheduledHours() {
  return LIMIT_NORMAL_ATTENDANCE_TO_SCHEDULED_HOURS === 1;
}

export function getAbsentFineEnabled() {
  return ABSENT_FINE_ENABLED === 1;
}

// LocalStorage keys for storing popup and fine rule maps.
// These are the keys used to persist per-worker rule overrides.
const POPUP_RULES_KEY = 'home_diary_popup_rules_v1';
const FINE_RULES_KEY = 'home_diary_fine_rules_v1';
const GLOBAL_POPUP_OVERRIDES_KEY = 'home_diary_global_popup_overrides_v1';

// Auto-cleanup: clear old global popup overrides on module load
// This ensures personal rules work without needing manual localStorage deletion
try {
  localStorage.removeItem(GLOBAL_POPUP_OVERRIDES_KEY);
  console.log('Cleared global popup overrides from localStorage');
} catch (e) {
  // ignore if running in environments where localStorage isn't available
}

// Read a persisted rules map from localStorage.
// Returns an empty object when no data exists or parsing fails.
function readStoredMap(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    return JSON.parse(raw || '{}') || {};
  } catch (e) {
    console.warn('Failed to read stored rules for', key, e);
    return {};
  }
}

function writeStoredMap(key, map) {
  try {
    localStorage.setItem(key, JSON.stringify(map || {}));
    return true;
  } catch (e) {
    console.warn('Failed to write stored rules for', key, e);
    return false;
  }
}

export function getStoredPersonPopupRules(personId) {
  const map = readStoredMap(POPUP_RULES_KEY);
  return map?.[personId] ?? null;
}

export function setStoredPersonPopupRules(personId, rules) {
  const map = readStoredMap(POPUP_RULES_KEY);
  map[personId] = rules;
  return writeStoredMap(POPUP_RULES_KEY, map);
}

export function getPopupRuleForPerson(popupKey, personId) {
  if (!popupKey || personId == null) return null;
  const rules = getStoredPersonPopupRules(personId);
  if (!rules || typeof rules !== 'object') return null;
  const rule = rules[popupKey];
  return rule && typeof rule === 'object' ? rule : null;
}

export function deleteStoredPersonPopupRules(personId) {
  const map = readStoredMap(POPUP_RULES_KEY);
  if (map?.[personId]) {
    delete map[personId];
    return writeStoredMap(POPUP_RULES_KEY, map);
  }
  return false;
}

export function getStoredPersonFineRules(personId) {
  const map = readStoredMap(FINE_RULES_KEY);
  return map?.[personId] ?? null;
}

export function setStoredPersonFineRules(personId, rules) {
  const map = readStoredMap(FINE_RULES_KEY);
  map[personId] = rules;
  return writeStoredMap(FINE_RULES_KEY, map);
}

export function deleteStoredPersonFineRules(personId) {
  const map = readStoredMap(FINE_RULES_KEY);
  if (map?.[personId]) {
    delete map[personId];
    return writeStoredMap(FINE_RULES_KEY, map);
  }
  return false;
}

// Initialize sample rules for provided IDs if not already present.
export function initializeRulesForIds(ids = [], popupRule = {}, fineRule = {}) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const popupMap = readStoredMap(POPUP_RULES_KEY);
  const fineMap = readStoredMap(FINE_RULES_KEY);
  let changed = false;
  ids.forEach(id => {
    const key = String(id);
    if (!popupMap[key] && popupRule && Object.keys(popupRule).length) {
      popupMap[key] = popupRule;
      changed = true;
    }
    if (!fineMap[key] && fineRule && Object.keys(fineRule).length) {
      fineMap[key] = fineRule;
      changed = true;
    }
  });
  if (changed) {
    writeStoredMap(POPUP_RULES_KEY, popupMap);
    writeStoredMap(FINE_RULES_KEY, fineMap);
  }
}

// Example rules (as requested for IDs 11 and 99)
// const EXAMPLE_POPUP_RULE = {
//   salary: { enabled: 1, reminderDays: 1, conditions: [] }
// };

// const EXAMPLE_FINE_RULE = {
//   absentFine: { enabled: 1, mode: 'threshold', threshold: 3, amount: 300, conditions: [] }
// };

// Apply example rules for IDs 11 and 99 if missing
// initializeRulesForIds([11, 99], EXAMPLE_POPUP_RULE, EXAMPLE_FINE_RULE);

/**
 * Merge and set a specific popup rule for multiple person IDs.
 * - `ids` can be numbers or strings
 * - `popupKey` is one of SUPPORTED_POPUP_MODES (e.g. 'birthday', 'salary')
 * - `rule` is the popup rule object to set/merge
 */
export function setPopupRuleForPerson(personId, popupKey, rule = {}) {
  if (personId == null || !popupKey) return false;
  const map = readStoredMap(POPUP_RULES_KEY);
  const key = String(personId);
  const existing = map[key] || {};
  const merged = { ...existing, [popupKey]: { ...(existing?.[popupKey] || {}), ...rule } };
  map[key] = merged;
  return writeStoredMap(POPUP_RULES_KEY, map);
}

export function setPopupRuleForIdAndMode(personId, popupKey, rule = {}) {
  if (personId == null || !popupKey) return false;
  const map = readStoredMap(POPUP_RULES_KEY);
  const key = String(personId);

  Object.keys(map).forEach(existingId => {
    if (existingId === key) return;
    const existingRuleSet = map[existingId];
    if (!existingRuleSet || typeof existingRuleSet !== 'object') return;
    if (!Object.prototype.hasOwnProperty.call(existingRuleSet, popupKey)) return;

    const nextRuleSet = { ...existingRuleSet };
    delete nextRuleSet[popupKey];

    if (Object.keys(nextRuleSet).length > 0) {
      map[existingId] = nextRuleSet;
    } else {
      delete map[existingId];
    }
  });

  const existing = map[key] || {};
  const merged = { ...existing, [popupKey]: { ...(existing?.[popupKey] || {}), ...rule } };
  map[key] = merged;
  return writeStoredMap(POPUP_RULES_KEY, map);
}

export function setPopupRuleForIds(ids = [], popupKey, rule = {}) {
  if (!Array.isArray(ids) || !popupKey) return false;
  let changed = false;
  ids.forEach(id => {
    if (setPopupRuleForPerson(id, popupKey, rule)) {
      changed = true;
    }
  });
  return changed;
}

export function createPopupCondition(field, op, value) {
  return { field, op, value };
}



export function setPopupRuleForIdsWithConditions(ids = [], popupKey, conditions = [], options = {}) {
  const rule = createPopupRuleWithConditions(popupKey, conditions, options);
  return setPopupRuleForIds(ids, popupKey, rule);
}

// Example: create a condition rule and assign it to specific IDs.
// This lets you attach a rule that only shows the popup when context matches.
// Example usage:
//   setPopupRuleForIdsWithConditions(
//     [1, 2],
//     'birthday',
//     [createPopupCondition('hasBirthday', '===', true)],
//     { enabled: 1, reminderDays: 0 }
//   );
export function evaluateCondition(condition = {}, context = {}) {
  if (!condition || typeof condition !== 'object') return false;
  const { field, op, value } = condition;
  if (!field || !op) return false;

  const path = String(field).split('.');
  let target = context;
  for (const segment of path) {
    if (target == null || typeof target !== 'object') {
      target = undefined;
      break;
    }
    target = target[segment];
  }

  switch (String(op)) {
    case '==': return target == value;
    case '===': return target === value;
    case '!=': return target != value;
    case '!==': return target !== value;
    case '>': return Number(target) > Number(value);
    case '<': return Number(target) < Number(value);
    case '>=': return Number(target) >= Number(value);
    case '<=': return Number(target) <= Number(value);
    case 'in':
      return Array.isArray(value)
        ? value.includes(target)
        : String(value).split(',').map(v => v.trim()).includes(String(target));
    case 'not_in':
      return Array.isArray(value)
        ? !value.includes(target)
        : !String(value).split(',').map(v => v.trim()).includes(String(target));
    case 'exists': return target !== undefined && target !== null;
    case 'not_exists': return target === undefined || target === null;
    default: return false;
  }
}

export function evaluateConditions(conditions = [], context = {}) {
  if (!Array.isArray(conditions) || conditions.length === 0) return false;
  return conditions.every(condition => evaluateCondition(condition, context));
}

export function shouldShowPopup(rule = {}, context = {}) {
  if (!rule || rule.enabled !== 1) return false;
  return evaluateConditions(rule.conditions || [], context);
}

// Example: assign/ensure `birthday` popup is enabled for IDs 1 and 2
// setPopupRuleForIds([1, 2], 'birthday', { enabled: 1, reminderDays: 0, conditions: [] });

// Assign sample popup possibilities to the selected IDs.
// Each popup mode is moved to its current target ID, so changing the sample ID
// removes the old storage entry for that mode and writes the new assignment.
TWENTY_ONE_POPUP_POSSIBILITIES.forEach(({ id, mode, rule }) => {
  setPopupRuleForIdAndMode(id, mode, rule);
});

// Global popup overrides (persisted). Use to enable one popup globally and
// disable others so the rest are controlled per-person via stored rules.
function readGlobalPopupOverrides() {
  try {
    const raw = localStorage.getItem(GLOBAL_POPUP_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.warn('Failed to read global popup overrides', e);
    return {};
  }
}

function writeGlobalPopupOverrides(map) {
  try {
    localStorage.setItem(GLOBAL_POPUP_OVERRIDES_KEY, JSON.stringify(map || {}));
    return true;
  } catch (e) {
    console.warn('Failed to write global popup overrides', e);
    return false;
  }
}

function getGlobalPopupOverrideValue(popupKey) {
  if (!popupKey) return undefined;
  const overrides = readGlobalPopupOverrides();
  if (!overrides || typeof overrides[popupKey] === 'undefined') {
    return undefined;
  }
  return Number(overrides[popupKey]) === 1;
}

export function getGlobalPopupOverrides() {
  return readGlobalPopupOverrides();
}

export function isPopupGloballyEnabled(popupKey) {
  const value = getGlobalPopupOverrideValue(popupKey);
  return value === undefined ? null : value;
}

// Enable only `popupKey` globally and disable all other popup types globally.
// Workers without a per-person rule will only see the globally-enabled popup.

// Apply/merge a popup rule to all workers. If `ids` is provided it applies only
// to those ids; otherwise it applies to all ids known in stored popup-map.
export function applyRuleToAllWorkers(popupKey, rule = {}, ids = null) {
  if (!popupKey || !rule) return false;
  const map = readStoredMap(POPUP_RULES_KEY);
  const targetIds = Array.isArray(ids) && ids.length ? ids.map(String) : Object.keys(map);
  // If no existing ids and ids not provided, nothing to do
  if (!targetIds || targetIds.length === 0) return false;
  targetIds.forEach(id => {
    const existing = map[id] || {};
    existing[popupKey] = { ...(existing[popupKey] || {}), ...rule };
    map[id] = existing;
  });
  return writeStoredMap(POPUP_RULES_KEY, map);
}

// New logic: Enable salary popup globally for all workers without per-worker rules
// This respects the hierarchy: per-worker rule > global override > DEFAULT_POPUP_RULES
export function enableGlobalSalaryPopup() {
  const overrides = {};
  const modes = SUPPORTED_POPUP_MODES || [];
  
  // Only set salary to enabled (1), leave others undefined so they use DEFAULT rules
  modes.forEach(mode => {
    if (mode === 'salary') {
      overrides[mode] = 1; // salary enabled globally
    }
  });
  
  return writeGlobalPopupOverrides(overrides);
}

// Disable global salary popup (allow workers to use DEFAULT_POPUP_RULES)
export function disableGlobalSalaryPopup() {
  const overrides = readGlobalPopupOverrides();
  delete overrides['salary'];
  return writeGlobalPopupOverrides(overrides);
}

// Example: make only `salary` popup global and ensure others are per-person
// controlled. Then apply a default birthday rule to all known workers.
// setGlobalPopupOnly('salary');
// applyRuleToAllWorkers('birthday', { enabled: 0 }, [/* optional ids */]);
// setGlobalPopupOnly('salary');
// setGlobalPopupOnly('salary');

// Enable global salary popup using new logic
// enableGlobalSalaryPopup();

export function getAbsentFineMode() {
  return ABSENT_FINE_MODE;
}

export function getAbsentFineThreshold() {
  return ABSENT_FINE_THRESHOLD;
}

export function getAbsentFineAmount() {
  return ABSENT_FINE_AMOUNT;
}

export function getAbsentFinePerDay() {
  return ABSENT_FINE_PER_DAY;
}

export function getMonthlyFixedAbsentFine() {
  return MONTHLY_FIXED_ABSENT_FINE;
}

export function getApplyFineOnlyOnUnpaidAbsence() {
  return APPLY_FINE_ONLY_ON_UNPAID_ABSENCE;
}

export function getApplyFineOnlyOnScheduledDays() {
  return APPLY_FINE_ONLY_ON_SCHEDULED_DAYS;
}

function normalizeFineMode(mode = '') {
  const normalizedMode = String(mode || '').toLowerCase();
  return SUPPORTED_FINE_MODES.includes(normalizedMode) ? normalizedMode : 'disabled';
}

function getWorkerFineRule(workerId = '') {
  const workerKey = String(workerId || '').trim();
  if (!workerKey) {
    return null;
  }

  const rawRule = typeof WORKER_FINE_RULES !== 'undefined'
    ? (WORKER_FINE_RULES[workerKey] || WORKER_FINE_RULES[Number(workerKey)])
    : null;
  if (!rawRule) {
    return null;
  }

  const mode = normalizeFineMode(rawRule.mode);
  const amount = Number(rawRule.amount || rawRule.perDayAmount || rawRule.per_day_amount || 0);
  const threshold = Number(rawRule.threshold || 0);
  const perDayAmount = Number(rawRule.perDayAmount || rawRule.per_day_amount || rawRule.per_day || 0);
  const weeklyAmount = Number(rawRule.weeklyAmount || rawRule.weekly_amount || 0);
  const monthlyAmount = Number(rawRule.monthlyAmount || rawRule.monthly_amount || 0);
  const fixedAmount = Number(rawRule.fixedAmount || rawRule.fixed_amount || rawRule.amount || 0);
  const percentage = Number(rawRule.percentage || rawRule.percent || 0);
  const tiers = Array.isArray(rawRule.tiers) ? rawRule.tiers : rawRule.tier ? rawRule.tier : [];
  const dailyCap = Number(rawRule.dailyCap || rawRule.daily_cap || 0);
  const monthlyCap = Number(rawRule.monthlyCap || rawRule.monthly_cap || 0);
  const graceDays = Number(rawRule.graceDays || rawRule.grace_days || 0);
  const hybridBase = Number(rawRule.hybridBase || rawRule.hybrid_base || 0);
  const hybridPerDay = Number(rawRule.hybridPerDay || rawRule.hybrid_per_day || 0) || perDayAmount || amount;
  const fixedFirstN = Number(rawRule.fixedFirstN || rawRule.fixed_first_n || 0);
  const pointsPerAbsence = Number(rawRule.pointsPerAbsence || rawRule.points_per_absence || 0);
  const pointValue = Number(rawRule.pointValue || rawRule.point_value || 0);
  const customAmount = Number(rawRule.customAmount || rawRule.custom_amount || 0);

  return {
    mode,
    threshold,
    amount,
    perDayAmount,
    weeklyAmount,
    monthlyAmount,
    fixedAmount,
    percentage,
    tiers,
    dailyCap,
    monthlyCap,
    graceDays,
    hybridBase,
    hybridPerDay,
    fixedFirstN,
    pointsPerAbsence,
    pointValue,
    customAmount,
  };
}

export function getSupportedFineModes() {
  return [...SUPPORTED_FINE_MODES];
}

export function getSupportedBonusModes() {
  return [...SUPPORTED_BONUS_MODES];
}

export function getBonusAmountForMonth({
  absentCount = 0,
  presentCount = 0,
  workerId = '',
  monthKey = '',
  dateKey = '',
  enabled = GLOBAL_BONUS_RULE.enabled,
  mode = GLOBAL_BONUS_RULE.mode,
  amount = GLOBAL_BONUS_RULE.amount,
  threshold = GLOBAL_BONUS_RULE.threshold,
  perDaySalary = 0,
}) {
  return getBonusAmount({
    absentCount,
    presentCount,
    workerId,
    monthKey,
    dateKey,
    enabled,
    mode,
    amount,
    threshold,
    perDaySalary,
  });
}

export function getBonusDetailForMonth(opts = {}) {
  return getBonusDetail(opts);
}

export function getBonusAmountForDate({
  absentCount = 0,
  presentCount = 0,
  workerId = '',
  dateKey = '',
  enabled = GLOBAL_BONUS_RULE.enabled,
  mode = GLOBAL_BONUS_RULE.mode,
  amount = GLOBAL_BONUS_RULE.amount,
  threshold = GLOBAL_BONUS_RULE.threshold,
  perDaySalary = 0,
}) {
  return getBonusAmount({
    absentCount,
    presentCount,
    workerId,
    dateKey,
    enabled,
    mode,
    amount,
    threshold,
    perDaySalary,
  });
}

export function getBonusDetailForDate(opts = {}) {
  return getBonusDetail(opts);
}

function normalizeBonusMode(mode = '') {
  const normalizedMode = String(mode || '').toLowerCase();
  return SUPPORTED_BONUS_MODES.includes(normalizedMode) ? normalizedMode : 'disabled';
}

function normalizeDateKey(dateKey = '') {
  const value = String(dateKey || '').trim();
  if (!value) return '';

  const isoMatch = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const dmyMatch = /^([0-9]{2})-([0-9]{2})-([0-9]{4})$/.exec(value);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  }

  const date = new Date(`${value}T00:00:00`);
  if (!Number.isNaN(date.getTime())) {
    const year = String(date.getFullYear()).padStart(4, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return value;
}

function getWorkerBonusRule(workerId = '', monthKey = '', dateKey = '') {
  const workerKey = String(workerId || '').trim();
  if (!workerKey) {
    return null;
  }

  const rawRule = typeof WORKER_BONUS_RULES !== 'undefined'
    ? (WORKER_BONUS_RULES[workerKey] || WORKER_BONUS_RULES[Number(workerKey)])
    : null;
  if (!rawRule) {
    return null;
  }

  const normalizedDateKey = normalizeDateKey(dateKey);
  const dateOverride = normalizedDateKey
    ? (rawRule.dateOverrides || {})[normalizedDateKey]
    : null;

  if (dateOverride && Number.isFinite(Number(dateOverride.amount))) {
    return {
      mode: 'override',
      amount: Number(dateOverride.amount),
      reason: String(dateOverride.reason || '').trim(),
    };
  }

  const monthlyOverride = monthKey
    ? (rawRule.monthlyOverrides || {})[String(monthKey).trim()]
    : null;

  if (monthlyOverride && Number.isFinite(Number(monthlyOverride.amount))) {
    return {
      mode: 'override',
      amount: Number(monthlyOverride.amount),
      reason: String(monthlyOverride.reason || '').trim(),
    };
  }

  if (rawRule.enabled === false) {
    return null;
  }

  const mode = normalizeBonusMode(rawRule.mode);
  const amount = Number(rawRule.amount || rawRule.perDayAmount || rawRule.per_day_amount || 0);
  const threshold = Number(rawRule.threshold || 0);
  const perDayAmount = Number(rawRule.perDayAmount || rawRule.per_day_amount || 0);
  const percentage = Number(rawRule.percentage || rawRule.percent || 0);
  const tiers = Array.isArray(rawRule.tiers) ? rawRule.tiers : rawRule.tier ? rawRule.tier : [];
  const dailyCap = Number(rawRule.dailyCap || rawRule.daily_cap || 0);
  const monthlyCap = Number(rawRule.monthlyCap || rawRule.monthly_cap || 0);
  const graceDays = Number(rawRule.graceDays || rawRule.grace_days || 0);
  const hybridBase = Number(rawRule.hybridBase || rawRule.hybrid_base || 0);
  const hybridPerDay = Number(rawRule.hybridPerDay || rawRule.hybrid_per_day || 0) || perDayAmount || amount;
  const fixedFirstN = Number(rawRule.fixedFirstN || rawRule.fixed_first_n || 0);
  const pointsPerPresent = Number(rawRule.pointsPerPresent || rawRule.points_per_present || 0);
  const pointValue = Number(rawRule.pointValue || rawRule.point_value || 0);
  const customAmount = Number(rawRule.customAmount || rawRule.custom_amount || 0);

  return {
    mode,
    amount,
    threshold,
    perDayAmount,
    percentage,
    tiers,
    dailyCap,
    monthlyCap,
    graceDays,
    hybridBase,
    hybridPerDay,
    fixedFirstN,
    pointsPerPresent,
    pointValue,
    customAmount,
  };
}

export function getBonusAmount({
  absentCount = 0,
  presentCount = 0,
  workerId = '',
  enabled = GLOBAL_BONUS_RULE.enabled,
  mode = GLOBAL_BONUS_RULE.mode,
  amount = GLOBAL_BONUS_RULE.amount,
  threshold = GLOBAL_BONUS_RULE.threshold,
  perDaySalary = 0,
  monthKey = '',
  dateKey = '',
}) {
  if (!enabled) {
    return 0;
  }

  const workerRule = getWorkerBonusRule(String(workerId || '').trim(), monthKey, dateKey);
  const effectiveMode = workerRule?.mode || mode;
  const effectiveAmount = Number(workerRule?.amount || amount || 0);
  const effectiveThreshold = Number(workerRule?.threshold || threshold || 0);
  const absenceCount = Number(absentCount || 0);
  const presenceCount = Number(presentCount || 0);

  if (effectiveMode === 'no_absent') {
    return absenceCount === 0 ? effectiveAmount : 0;
  }

  const safeNum = (v) => Number(v || 0);

  if (effectiveMode === 'tiered') {
    const tiers = Array.isArray(workerRule?.tiers) ? workerRule.tiers : [];
    if (tiers.length) {
      const applicable = tiers
        .map(t => ({ threshold: safeNum(t.threshold), amount: safeNum(t.amount) }))
        .filter(t => presenceCount >= t.threshold)
        .sort((a, b) => b.threshold - a.threshold)[0];
      return applicable ? applicable.amount : 0;
    }
    return presenceCount >= effectiveThreshold ? effectiveAmount : 0;
  }

  if (effectiveMode === 'percentage') {
    const pct = safeNum(workerRule?.percentage || amount || 0);
    return Math.round(presenceCount * safeNum(perDaySalary) * (pct / 100));
  }

  if (effectiveMode === 'daily_cap') {
    const perDay = Math.min(effectiveAmount, safeNum(workerRule?.dailyCap) || effectiveAmount);
    return perDay * presenceCount;
  }

  if (effectiveMode === 'monthly_cap') {
    const total = effectiveAmount * presenceCount;
    const cap = safeNum(workerRule?.monthlyCap) || 0;
    return cap > 0 ? Math.min(total, cap) : total;
  }

  if (effectiveMode === 'grace') {
    const grace = safeNum(workerRule?.graceDays) || 0;
    return absenceCount <= grace ? effectiveAmount : 0;
  }

  if (effectiveMode === 'hybrid') {
    const base = safeNum(workerRule?.hybridBase) || 0;
    const per = safeNum(workerRule?.hybridPerDay) || effectiveAmount;
    return base + per * presenceCount;
  }

  if (effectiveMode === 'fixed_then_per_day') {
    const n = safeNum(workerRule?.fixedFirstN) || 0;
    const fixed = safeNum(workerRule?.amount || workerRule?.fixedAmount || 0);
    const per = safeNum(workerRule?.perDayAmount) || effectiveAmount;
    if (presenceCount <= n) return fixed;
    return fixed + per * (presenceCount - n);
  }

  if (effectiveMode === 'points') {
    const pts = safeNum(workerRule?.pointsPerPresent) || 0;
    const val = safeNum(workerRule?.pointValue) || effectiveAmount || 0;
    const totalPoints = pts * presenceCount;
    return totalPoints * val;
  }

  if (effectiveMode === 'fixed') {
    return effectiveAmount;
  }

  if (effectiveMode === 'custom') {
    return safeNum(workerRule?.customAmount || amount || 0);
  }

  if (effectiveMode === 'custom90') {
    const totalDays = absenceCount + presenceCount;
    if (totalDays <= 0) {
      return 0;
    }

    const attendanceRate = (presenceCount / totalDays) * 100;
    return attendanceRate >= 90 ? safeNum(workerRule?.customAmount || amount || 0) : 0;
  }

  if (effectiveMode === 'per_day') {
    return presenceCount * effectiveAmount;
  }

  if (effectiveMode === 'threshold') {
    return presenceCount >= effectiveThreshold ? effectiveAmount : 0;
  }

  if (effectiveMode === 'weekly') {
    return presenceCount >= 1 ? effectiveAmount : 0;
  }

  if (effectiveMode === 'monthly') {
    return effectiveAmount;
  }

  if (effectiveMode === 'override') {
    return effectiveAmount;
  }

  return 0;
}

export function getBonusDetail(opts = {}) {
  const {
    absentCount = 0,
    presentCount = 0,
    workerId = '',
    monthKey = '',
    dateKey = '',
    enabled = GLOBAL_BONUS_RULE.enabled,
    mode = GLOBAL_BONUS_RULE.mode,
    amount = GLOBAL_BONUS_RULE.amount,
    threshold = GLOBAL_BONUS_RULE.threshold,
    perDaySalary = 0,
  } = opts;

  const workerRule = getWorkerBonusRule(String(workerId || '').trim(), monthKey, dateKey);
  const effectiveMode = workerRule?.mode || mode;
  const computed = getBonusAmount({ absentCount, presentCount, workerId, enabled, mode, amount, threshold, perDaySalary, monthKey, dateKey });

  const safeNum = (v) => Number(v || 0);
  let label = '';

  switch (effectiveMode) {
    case 'no_absent':
      label = workerRule ? `No-absent rule: pays ${safeNum(workerRule.amount || amount)}` : `No-absent rule: pays ${safeNum(amount)}`;
      break;
    case 'fixed':
      label = `Fixed bonus: ${computed}`;
      break;
    case 'custom':
      label = `Custom bonus: ${computed}`;
      break;
    case 'custom90':
      label = `Custom 90% bonus: ${computed}`;
      break;
    case 'per_day':
      label = `Per-day: ${safeNum(workerRule?.perDayAmount || amount)} × ${presentCount} = ${computed}`;
      break;
    case 'threshold':
      label = `Threshold: requires ${safeNum(workerRule?.threshold || threshold)} present → pays ${computed}`;
      break;
    case 'weekly':
      label = `Weekly: pays ${computed} when weekly condition met`;
      break;
    case 'monthly':
      label = `Monthly: pays ${computed}`;
      break;
    case 'override':
      label = workerRule ? `Override bonus: ${workerRule.reason || computed}` : `Override bonus: ${computed}`;
      break;
    case 'percentage': {
      const pct = safeNum(workerRule?.percentage || workerRule?.percent || amount || 0);
      label = `Percentage: ${pct}% of per-day salary × ${presentCount} = ${computed}`;
      break;
    }
    case 'tiered': {
      const tiers = Array.isArray(workerRule?.tiers) ? workerRule.tiers : [];
      if (tiers.length) {
        const applicable = tiers
          .map(t => ({ threshold: safeNum(t.threshold), amount: safeNum(t.amount) }))
          .filter(t => presentCount >= t.threshold)
          .sort((a, b) => b.threshold - a.threshold)[0];
        if (applicable) {
          label = `Tiered: matched threshold ${applicable.threshold} → ${applicable.amount}`;
        } else {
          label = 'Tiered: no tier matched';
        }
      } else {
        label = `Tiered fallback: threshold ${safeNum(threshold)} → pays ${computed}`;
      }
      break;
    }
    case 'daily_cap':
      label = `Daily-cap: per-day ${safeNum(workerRule?.dailyCap) || safeNum(amount)} → total ${computed}`;
      break;
    case 'monthly_cap':
      label = `Monthly-cap: capped to ${safeNum(workerRule?.monthlyCap) || 0} → total ${computed}`;
      break;
    case 'grace':
      label = `Grace: allowed ${safeNum(workerRule?.graceDays) || 0} absences → pays ${computed}`;
      break;
    case 'hybrid':
      label = `Hybrid: base ${safeNum(workerRule?.hybridBase)} + per-day ${safeNum(workerRule?.hybridPerDay)} × ${presentCount} = ${computed}`;
      break;
    case 'fixed_then_per_day':
      label = `Fixed-first ${safeNum(workerRule?.fixedFirstN)}: fixed ${safeNum(workerRule?.fixedAmount)} then per-day ${safeNum(workerRule?.perDayAmount)} → ${computed}`;
      break;
    case 'points':
      label = `Points: ${safeNum(workerRule?.pointsPerPresent)} pts × ${presentCount} × ${safeNum(workerRule?.pointValue)} = ${computed}`;
      break;
    default:
      label = `Computed bonus: ${computed}`;
  }

  return {
    amount: computed,
    mode: effectiveMode,
    label,
  };
}

export function getMonthlyBonusesSummary() {
  return Object.keys(WORKER_BONUS_RULES).map((idKey) => {
    const id = Number(idKey);
    const raw = WORKER_BONUS_RULES[idKey];
    if (!raw || raw.enabled === false) return null;
    const mode = normalizeBonusMode(raw.mode);
    if (mode !== 'monthly') return null;
    const amount = Number(raw.monthlyAmount || raw.amount || 0);
    const label = `Worker ${id} — monthly bonus ${amount}`;
    return { workerId: id, mode, amount, label };
  }).filter(Boolean);
}

export function getAbsentFinePenalty({
  absentCount = 0,
  enabled = getAbsentFineEnabled(),
  mode = getAbsentFineMode(),
  threshold = getAbsentFineThreshold(),
  perDaySalary = 0,
  amount = getAbsentFineAmount(),
  workerId = '',
}) {
  if (!enabled || mode === 'disabled') {
    return 0;
  }

  const count = Number(absentCount || 0);
  const workerRule = getWorkerFineRule(String(workerId || '').trim());
  const effectiveMode = workerRule?.mode || mode;
  const effectiveThreshold = Number(workerRule?.threshold || threshold || 0);
  const fineAmount = Number(workerRule?.amount || amount || perDaySalary || 0);

  // helper to safe-number
  const safeNum = (v) => Number(v || 0);

  // tiered: workerRule.tiers expected as array of { threshold, amount }
  if (effectiveMode === 'tiered') {
    const tiers = Array.isArray(workerRule?.tiers) ? workerRule.tiers : [];
    if (tiers.length) {
      // pick highest threshold that is <= count
      const applicable = tiers
        .map(t => ({ threshold: safeNum(t.threshold), amount: safeNum(t.amount) }))
        .filter(t => count >= t.threshold)
        .sort((a, b) => b.threshold - a.threshold)[0];
      return applicable ? applicable.amount : 0;
    }
    // fallback to threshold behavior
    return count >= effectiveThreshold ? fineAmount : 0;
  }

  if (effectiveMode === 'percentage') {
    const pct = safeNum(workerRule?.percentage || amount || 0);
    return Math.round(count * safeNum(perDaySalary) * (pct / 100));
  }

  if (effectiveMode === 'daily_cap') {
    const perDay = Math.min(fineAmount, safeNum(workerRule?.dailyCap) || fineAmount);
    return perDay * count;
  }

  if (effectiveMode === 'monthly_cap') {
    const total = fineAmount * count;
    const cap = safeNum(workerRule?.monthlyCap) || 0;
    return cap > 0 ? Math.min(total, cap) : total;
  }

  if (effectiveMode === 'grace') {
    const grace = safeNum(workerRule?.graceDays) || 0;
    if (count <= grace) return 0;
    const chargedDays = count - grace;
    return chargedDays * fineAmount;
  }

  if (effectiveMode === 'late') {
    const lateAmount = safeNum(workerRule?.amount || workerRule?.lateAmount || fineAmount);
    return count * lateAmount;
  }

  if (effectiveMode === 'hybrid') {
    const base = safeNum(workerRule?.hybridBase) || 0;
    const per = safeNum(workerRule?.hybridPerDay) || fineAmount;
    return base + per * count;
  }

  if (effectiveMode === 'fixed_then_per_day') {
    const n = safeNum(workerRule?.fixedFirstN) || 0;
    const fixed = safeNum(workerRule?.fixedAmount) || 0;
    const per = safeNum(workerRule?.perDayAmount) || fineAmount;
    if (count <= n) return fixed;
    return fixed + per * (count - n);
  }

  if (effectiveMode === 'points') {
    const pts = safeNum(workerRule?.pointsPerAbsence) || 0;
    const val = safeNum(workerRule?.pointValue) || fineAmount || 0;
    const totalPoints = pts * count;
    return totalPoints * val;
  }

  if (effectiveMode === 'threshold') {
    return count >= effectiveThreshold ? fineAmount : 0;
  }

  if (effectiveMode === 'weekly') {
    return count >= 1 ? fineAmount : 0;
  }

  if (effectiveMode === 'monthly') {
    return count >= 1 ? fineAmount : 0;
  }

  if (effectiveMode === 'fixed') {
    return fineAmount;
  }

  if (effectiveMode === 'custom') {
    return safeNum(workerRule?.customAmount || amount || 0);
  }

  if (effectiveMode === 'per_day') {
    return count * fineAmount;
  }

  return 0;
}





export function getPayableHours(actualHours, scheduledHours) {
  const actual = Number(actualHours || 0);
  const scheduled = Number(scheduledHours || 0);

  // Convert to minutes to apply thresholds and rounding
  const actualMinutes = Math.max(0, Math.round(actual * 60));

  // payableTiny attendance threshold: treat < 5 minutes as absent (no pay); 5 minutes is payable
  if (actualMinutes < 1) return 0;

  // Round to nearest 5 minutes for payroll calculation
  const roundedMinutes = Math.round(actualMinutes / 5) * 5;

  // If configured to limit payable hours to scheduled hours, apply cap
  if (getLimitNormalAttendanceToScheduledHours() && scheduled > 0) {
    const scheduledMinutes = Math.max(0, Math.round(scheduled * 60));
    const payableMinutes = Math.min(roundedMinutes, scheduledMinutes);
    return payableMinutes / 60;
  }

  return roundedMinutes / 60;
}

function getMonthKeyFromDateValue(value) {
  if (!value) return '';

  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw.slice(0, 7);
  }

  const dateLike = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dateLike) {
    const [, first, second, yearText] = dateLike;
    const firstNum = Number(first);
    const secondNum = Number(second);
    const year = Number(yearText.length === 2 ? `20${yearText}` : yearText);

    if (Number.isFinite(year)) {
      if (firstNum > 12 && secondNum <= 12) {
        return `${year}-${String(secondNum).padStart(2, '0')}`;
      }

      if (secondNum > 12 && firstNum <= 12) {
        return `${year}-${String(firstNum).padStart(2, '0')}`;
      }

      if (firstNum <= 12 && secondNum <= 12) {
        return `${year}-${String(firstNum).padStart(2, '0')}`;
      }
    }
  }

  const date = new Date(raw);
  if (!Number.isNaN(date.getTime())) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  const fallbackMatch = raw.match(/(\d{4})[-/](\d{1,2})/);
  if (fallbackMatch) {
    return `${fallbackMatch[1]}-${String(Number(fallbackMatch[2])).padStart(2, '0')}`;
  }

  return raw.slice(0, 7);
}

export function allocateSalaryPayment({
  amount,
  currentDue = 0,
  previousDue = 0,
  carriedCredit = 0,
}) {
  const paymentAmount = Math.max(0, Number(amount || 0));
  const currentDueAmount = Math.max(0, Number(currentDue || 0));
  const previousDueAmount = Math.max(0, Number(previousDue || 0));
  const creditAmount = Math.max(0, Number(carriedCredit || 0));

  const useCredit = Math.min(paymentAmount, creditAmount);
  const remainingAfterCredit = Math.max(0, paymentAmount - useCredit);

  let remainingAmount = remainingAfterCredit;
  const payToPrevious = Math.min(remainingAmount, previousDueAmount);
  remainingAmount = Math.max(0, remainingAmount - payToPrevious);
  const payToCurrent = Math.min(remainingAmount, currentDueAmount);
  const extra = Math.max(0, remainingAmount - payToCurrent);

  return {
    usedCredit: useCredit,
    payToPrevious,
    payToCurrent,
    extra,
  };
}

export function getMonthPaymentTotal(paymentHistory = [], monthKey = '') {
  const month = String(monthKey || '').trim();
  if (!month || !Array.isArray(paymentHistory)) {
    return 0;
  }

  return paymentHistory.reduce((sum, payment) => {
    const paymentMonth = getMonthKeyFromDateValue(payment.payment_date || payment.created_at);
    const paymentType = String(payment.payment_type || '').toLowerCase();

    if (paymentMonth !== month) {
      return sum;
    }

    if (paymentType.startsWith('loan') || paymentType === 'carry-over') {
      return sum;
    }

    return sum + Number(payment.amount || 0);
  }, 0);
}

export function calculateNextUnpaidBalance({
  previousDue = 0,
  currentDue = 0,
  payToPrevious = 0,
  payToCurrent = 0,
}) {
  const previousAmount = Math.max(0, Number(previousDue || 0));
  const currentAmount = Math.max(0, Number(currentDue || 0));
  const previousPayment = Math.max(0, Number(payToPrevious || 0));
  const currentPayment = Math.max(0, Number(payToCurrent || 0));

  const remainingPrevious = Math.max(0, previousAmount - previousPayment);
  const remainingCurrent = Math.max(0, currentAmount - currentPayment);

  return remainingPrevious + remainingCurrent;
}

export function calculateRemainingSalaryAfterExtra({
  totalSalary = 0,
  paidSalary = 0,
  currentMonthLoanPaid = 0,
  extraPayment = 0,
}) {
  const total = Math.max(0, Number(totalSalary || 0));
  const paid = Math.max(0, Number(paidSalary || 0));
  const loanPaid = Math.max(0, Number(currentMonthLoanPaid || 0));
  const extra = Math.max(0, Number(extraPayment || 0));

  return Math.max(0, total - paid - loanPaid - extra);
}

export function calculateNextMonthRemaining({
  currentMonthDue = 0,
  paidThisMonth = 0,
  loanDeductionThisMonth = 0,
}) {
  const due = Math.max(0, Number(currentMonthDue || 0));
  const paid = Math.max(0, Number(paidThisMonth || 0));
  const loanDeduction = Math.max(0, Number(loanDeductionThisMonth || 0));
  const effectivePaid = Math.max(0, paid - loanDeduction);

  return Math.max(0, due - effectivePaid);
}


