const STORAGE_KEY = 'home-diary-sqlite-db-v1';

let databasePromise = null;

function hasLocalStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

function base64ToBytes(base64) {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function persistDatabase(db) {
  if (!hasLocalStorage()) {
    return;
  }

  const exported = db.export();
  window.localStorage.setItem(STORAGE_KEY, bytesToBase64(exported));
}

function runStatements(db, statements) {
  statements.forEach((statement) => db.run(statement));
}

function seedWorkTypes(db) {
  const workTypes = [
    ['daily', 'Daily'],
    ['hourly', 'Hourly'],
    ['weekly', 'Weekly'],
    ['monthly', 'Monthly'],
    ['monthlyDays', 'Multiple Days in a Week/Month'],
    ['onceVisit', 'Once Visit']
  ];

  workTypes.forEach(([code, label]) => {
    db.run('INSERT OR IGNORE INTO work_types (code, label) VALUES (?, ?)', [code, label]);
  });
}

function initializeSchema(db) {
  runStatements(db, [
    'PRAGMA foreign_keys = ON',
    `CREATE TABLE IF NOT EXISTS workers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      gender TEXT,
      age INTEGER,
      service TEXT NOT NULL,
      price_per_quantity REAL,
      price_per_hour REAL,
      work_type TEXT NOT NULL,
      fixed_salary REAL DEFAULT 0,
      loan_balance REAL DEFAULT 0,
      created_at TEXT NOT NULL,
      
    )`,
    `CREATE TABLE IF NOT EXISTS work_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS worker_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL,
      schedule_kind TEXT NOT NULL,
      schedule_key TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(worker_id) REFERENCES workers(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL,
      attendance_date TEXT NOT NULL,
      status TEXT NOT NULL,
      time_in TEXT,
      time_out TEXT,
      quantity REAL,
      price_per_quantity REAL,
      paper TEXT,
      is_extra INTEGER DEFAULT 0,
      extra_schedule_id INTEGER,
      extra_amount REAL,
      extra_per_hour REAL,
      absent_payment_status TEXT DEFAULT 'unpaid',
      created_at TEXT NOT NULL,
      UNIQUE(worker_id, attendance_date),
      FOREIGN KEY(worker_id) REFERENCES workers(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS extra_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL,
      attendance_date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      per_hour REAL NOT NULL,
      calculated_amount REAL,
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(worker_id) REFERENCES workers(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS payment_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      payment_type TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(worker_id) REFERENCES workers(id) ON DELETE CASCADE
    )`
  ]);

  // Loans and installments
  runStatements(db, [
    `CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL,
      total_amount REAL NOT NULL,
      remaining_balance REAL NOT NULL,
      installment_count INTEGER DEFAULT 1,
      installment_amount REAL DEFAULT 0,
      frequency TEXT DEFAULT 'one-time',
      start_date TEXT,
      next_due_date TEXT,
      status TEXT DEFAULT 'active',
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(worker_id) REFERENCES workers(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS loan_installments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      amount REAL NOT NULL,
      paid_amount REAL DEFAULT 0,
      status TEXT DEFAULT 'due',
      payment_history_id INTEGER,
      created_at TEXT NOT NULL,
      FOREIGN KEY(loan_id) REFERENCES loans(id) ON DELETE CASCADE
    )`
  ]);

  seedWorkTypes(db);
  ensureWorkerColumns(db);
  ensureAttendanceColumns(db);
  persistDatabase(db);
}

function ensureWorkerColumns(db) {
  const currentColumns = queryAll(db, `PRAGMA table_info(workers)`).map((col) => col.name);

  if (!currentColumns.includes('age')) {
    db.run('ALTER TABLE workers ADD COLUMN age INTEGER');
  }
  if (!currentColumns.includes('price_per_quantity')) {
    db.run('ALTER TABLE workers ADD COLUMN price_per_quantity REAL');
  }
  if (!currentColumns.includes('price_per_hour')) {
    db.run('ALTER TABLE workers ADD COLUMN price_per_hour REAL');
  }
  if (!currentColumns.includes('paper_name')) {
    db.run('ALTER TABLE workers ADD COLUMN paper_name TEXT');
  }
  if (!currentColumns.includes('paper_price')) {
    db.run('ALTER TABLE workers ADD COLUMN paper_price REAL');
  }
  if (!currentColumns.includes('total_salary')) {
    db.run('ALTER TABLE workers ADD COLUMN total_salary REAL DEFAULT 0');
  }
  if (!currentColumns.includes('paid_salary')) {
    db.run('ALTER TABLE workers ADD COLUMN paid_salary REAL DEFAULT 0');
  }
  if (!currentColumns.includes('salary_credit')) {
    db.run('ALTER TABLE workers ADD COLUMN salary_credit REAL DEFAULT 0');
  }
  if (!currentColumns.includes('unpaid_balance')) {
    db.run('ALTER TABLE workers ADD COLUMN unpaid_balance REAL DEFAULT 0');
  }
    if (!currentColumns.includes('loan_balance')) {
      db.run('ALTER TABLE workers ADD COLUMN loan_balance REAL DEFAULT 0');
    }
  if (!currentColumns.includes('performance_rating')) {
    db.run('ALTER TABLE workers ADD COLUMN performance_rating REAL DEFAULT 0');
  }
}

function ensureAttendanceColumns(db) {
  const currentColumns = queryAll(db, `PRAGMA table_info(attendance_records)`).map((col) => col.name);

  if (!currentColumns.includes('quantity')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN quantity REAL');
  }
  if (!currentColumns.includes('paper')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN paper TEXT');
  }
  if (!currentColumns.includes('is_extra')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN is_extra INTEGER DEFAULT 0');
  }
  if (!currentColumns.includes('extra_schedule_id')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN extra_schedule_id INTEGER');
  }
  if (!currentColumns.includes('extra_amount')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN extra_amount REAL');
  }
  if (!currentColumns.includes('extra_per_hour')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN extra_per_hour REAL');
  }
  if (!currentColumns.includes('price_per_hour')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN price_per_hour REAL');
  }
  if (!currentColumns.includes('custom_day_amount')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN custom_day_amount REAL');
  }
  if (!currentColumns.includes('absent_payment_status')) {
    db.run("ALTER TABLE attendance_records ADD COLUMN absent_payment_status TEXT DEFAULT 'unpaid'");
  }

  if (!currentColumns.includes('price_per_quantity')) {
    db.run('ALTER TABLE attendance_records ADD COLUMN price_per_quantity REAL');
  }
}

function queryAll(db, sql, params = []) {
  const statement = db.prepare(sql);
  statement.bind(params);
  
  const rows = [];
  while (statement.step()) {
    rows.push(statement.getAsObject());
  }

  statement.free();
  return rows;
}

function queryOne(db, sql, params = []) {
  const rows = queryAll(db, sql, params);
  return rows[0] || null;
}

function normalizePaperSelections(worker) {
  if (Array.isArray(worker?.paperSelections) && worker.paperSelections.length) {
    return worker.paperSelections;
  }

  const rawName = worker?.paper_name || '';
  const rawPrice = Number(worker?.paper_price || 0);

  if (typeof rawName === 'string' && rawName.trim()) {
    const trimmedName = rawName.trim();

    if (trimmedName.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmedName);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      } catch (error) {
        // ignore and fall back to simple parsing
      }
    }

    const names = trimmedName.split(',').map((name) => name.trim()).filter(Boolean);
    if (names.length > 0) {
      const perPaperPrice = names.length > 0 ? rawPrice / names.length : 0;
      return names.map((name) => ({ name, price: Number(perPaperPrice.toFixed(2)) }));
    }
  }

  return [];
}

export async function getAttendanceRecordsForWorker(workerId, monthKey) {
  const db = await getDatabase();
  const sql = `SELECT attendance_date, status, time_in, time_out, quantity, price_per_quantity, price_per_hour, paper
               , is_extra, extra_schedule_id, extra_amount, extra_per_hour, custom_day_amount, absent_payment_status
               FROM attendance_records
               WHERE worker_id = ?
                 AND attendance_date LIKE ?
               ORDER BY attendance_date DESC`;
  return queryAll(db, sql, [workerId, `${monthKey}-%`]);
}

export async function getAttendanceRecordByWorkerAndDate(workerId, attendanceDate) {
  const db = await getDatabase();
  const row = queryOne(
    db,
    `SELECT attendance_date, status, time_in, time_out, quantity, price_per_quantity, price_per_hour, paper, is_extra, extra_schedule_id, extra_amount, extra_per_hour, custom_day_amount, absent_payment_status
     FROM attendance_records
     WHERE worker_id = ?
       AND attendance_date = ?`,
    [workerId, attendanceDate]
  );
  return row;
}

export async function getExtraSchedulesForWorkerAndMonth(workerId, monthKey) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT id, worker_id, attendance_date, start_time, end_time, per_hour, calculated_amount, notes
     FROM extra_schedules
     WHERE worker_id = ? AND attendance_date LIKE ?
     ORDER BY attendance_date ASC`,
    [workerId, `${monthKey}-%`]
  );

  return rows;
}

export async function getTotalPaymentPerWorker() {
  const db = await getDatabase();
  const results = queryAll(
    db,
    `SELECT 
       w.id, 
       w.name, 
       w.contact,
       w.service,
       COALESCE(SUM(ph.amount), 0) AS total_payment,
       COUNT(ph.id) AS payment_count
     FROM workers w
     LEFT JOIN payment_history ph ON w.id = ph.worker_id
     GROUP BY w.id, w.name, w.contact, w.service
     ORDER BY total_payment DESC`
  );
  return results;
}

export async function handleTotalPaymentPerWorker() {
  return getTotalPaymentPerWorker();
}

export async function getWorkersWithWeeklyWorkType() {
  const db = await getDatabase();
  const workers = queryAll(
    db,
    `SELECT id, name, contact, age, service, work_type
     FROM workers
     WHERE work_type = 'weekly'
     ORDER BY name ASC`
  );
  return workers;
}

export async function getWeeklyMilkerWorkers() {
  const db = await getDatabase();
  const workers = queryAll(
    db,
    `SELECT id, name, contact, age, service, work_type
     FROM workers
     WHERE work_type = 'weekly'
       AND LOWER(service) LIKE '%milk%'
     ORDER BY name ASC`
  );
  return workers;
}

export async function getWorkersOlderThan30() {
  const db = await getDatabase();
  const workers = queryAll(
    db,
    `SELECT id, name, contact, age, service, work_type
     FROM workers
     WHERE work_type = 'weekly'
       AND age > 30
     ORDER BY name ASC`
  );
  return workers;
}

export async function getWorkersWithLoanBalance() {
  const db = await getDatabase();
  const workers = queryAll(
    db,
    `SELECT id, name, contact, age, service, work_type
     FROM workers
     WHERE work_type = 'weekly'
       AND loan_balance > 0
     ORDER BY name ASC`
  );
  return workers;
}

export async function getWorkersWithContactPrefix(prefix) {
  const db = await getDatabase();
  const workers = queryAll(
    db,
    `SELECT id, name, contact, age, service, work_type
     FROM workers
     WHERE work_type = 'weekly'
       AND contact LIKE ?
     ORDER BY name ASC`,
    [`${prefix}%`]
  );
  return workers;
}

export async function getWorkerCountByServiceType() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT service, COUNT(id) AS worker_count
     FROM workers
     GROUP BY service
     ORDER BY worker_count DESC`
  );
  return rows;
}

export async function getTotalWorkerCount() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT COUNT(*) AS total_workers
     FROM workers`
  );
  return rows;
}

export async function getAverageHourlyPrice() {
  const db = await getDatabase();
  const row = queryOne(
    db,
    `SELECT AVG(price_per_hour) AS avg_price_per_hour
     FROM workers
     WHERE price_per_hour > 0
       AND LOWER(service) NOT LIKE '%newspap%'
       AND LOWER(service) NOT LIKE '%milk%'`
  );
  return row ? [row] : [{ avg_price_per_hour: 0 }];
}

export async function getWorkerWithMaxFixedSalary() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT id,
            name,
            contact,
            service,
            age,
            COALESCE(fixed_salary, 0) AS fixed_salary
     FROM workers
     ORDER BY fixed_salary DESC
     LIMIT 1`
  );
  return rows;
}

export async function getServicesWithMoreThanWorkers(minCount) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT service, COUNT(id) AS worker_count
     FROM workers
     GROUP BY service
     HAVING worker_count > ?
     ORDER BY worker_count DESC`,
    [Number(minCount)]
  );
  return rows;
}

export async function getWorkersWithPaymentAbove(amount) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT w.id,
            w.name,
            w.contact,
            w.service,
            COALESCE(SUM(ph.amount), 0) AS total_payment,
            COUNT(ph.id) AS payment_count
     FROM workers w
     LEFT JOIN payment_history ph ON w.id = ph.worker_id
     GROUP BY w.id, w.name, w.contact, w.service
     HAVING total_payment > ?
     ORDER BY total_payment DESC`,
    [Number(amount)]
  );
  return rows;
}

export async function getPaymentCountByMonth(monthKey) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT SUBSTR(payment_date, 1, 7) AS month,
            COUNT(id) AS payment_count,
            COALESCE(SUM(amount), 0) AS total_paid
     FROM payment_history
     WHERE SUBSTR(payment_date, 1, 7) = ?
     GROUP BY month`,
    [String(monthKey)]
  );
  return rows;
}

export async function getTotalBusinessExpense() {
  const db = await getDatabase();
  const row = queryOne(
    db,
    `SELECT COALESCE(SUM(amount), 0) AS total_expense
     FROM payment_history`
  );
  return row || { total_expense: 0 };
}

export async function getWorkersSalarySummary() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT id,
            name,
            COALESCE(total_salary, 0) AS total_salary,
            COALESCE(paid_salary, 0) AS paid_salary,
            COALESCE(total_salary, 0) - COALESCE(paid_salary, 0) AS remaining_salary
     FROM workers
     ORDER BY name ASC`
  );
  return rows;
}

export async function getMonthlySalaryReport(monthKey) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT w.id,
            w.name,
            w.service,
            COALESCE(w.total_salary, 0) AS total_salary,
            COALESCE(SUM(ph.amount), 0) AS paid_in_month,
            COALESCE(w.total_salary, 0) - COALESCE(SUM(ph.amount), 0) AS remaining_salary
     FROM workers w
     LEFT JOIN payment_history ph ON w.id = ph.worker_id AND SUBSTR(ph.payment_date, 1, 7) = ?
     GROUP BY w.id, w.name, w.service, w.total_salary
     ORDER BY w.name ASC`,
    [String(monthKey)]
  );
  return rows;
}

export async function getAttendanceCountsByWorker() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT w.id,
            w.name,
            COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS present_count,
            COALESCE(SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END), 0) AS absent_count
     FROM workers w
     LEFT JOIN attendance_records a ON w.id = a.worker_id
     GROUP BY w.id, w.name
     ORDER BY w.name ASC`
  );
  return rows;
}

export async function getAttendanceRecordsForMonth(monthKey) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT a.id,
            a.worker_id,
            a.attendance_date,
            a.status,
            w.name,
            w.service
     FROM attendance_records a
     JOIN workers w ON a.worker_id = w.id
     WHERE SUBSTR(a.attendance_date, 1, 7) = ?
     ORDER BY a.attendance_date DESC`,
    [String(monthKey)]
  );
  return rows;
}

export async function getAttendanceRecordsForDateRange(startDate, endDate) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT a.id,
            a.worker_id,
            a.attendance_date,
            a.status,
            w.name,
            w.service
     FROM attendance_records a
     JOIN workers w ON a.worker_id = w.id
     WHERE a.attendance_date BETWEEN ? AND ?
     ORDER BY a.attendance_date DESC`,
    [String(startDate), String(endDate)]
  );
  return rows;
}

export async function getWorkersPresentOnSunday() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT DISTINCT w.id,
                     w.name,
                     w.service,
                     a.attendance_date
     FROM attendance_records a
     JOIN workers w ON a.worker_id = w.id
     WHERE a.status = 'present'
       AND STRFTIME('%w', a.attendance_date) = '0'
     ORDER BY w.name ASC, a.attendance_date DESC`
  );
  return rows;
}

export async function getAttendancePercentageByWorker() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT w.id,
            w.name,
            w.service,
            COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS present_days,
            COALESCE(SUM(CASE WHEN a.status IN ('present', 'absent') THEN 1 ELSE 0 END), 0) AS total_scheduled_days,
            CASE WHEN COALESCE(SUM(CASE WHEN a.status IN ('present', 'absent') THEN 1 ELSE 0 END), 0) = 0 THEN 0
                 ELSE ROUND(COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) * 100.0 /
                            COALESCE(SUM(CASE WHEN a.status IN ('present', 'absent') THEN 1 ELSE 0 END), 0), 2)
            END AS attendance_percentage
     FROM workers w
     LEFT JOIN attendance_records a ON w.id = a.worker_id
     GROUP BY w.id, w.name, w.service
     ORDER BY attendance_percentage DESC, w.name ASC`
  );
  return rows;
}

export async function getWorkersWithAbsentDaysMoreThan(minAbsentDays) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT w.id,
            w.name,
            w.service,
            COALESCE(SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END), 0) AS absent_count
     FROM workers w
     LEFT JOIN attendance_records a ON w.id = a.worker_id
     GROUP BY w.id, w.name, w.service
     HAVING absent_count > ?
     ORDER BY absent_count DESC`,
    [Number(minAbsentDays)]
  );
  return rows;
}

export async function getMonthlyAttendanceTotals() {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT SUBSTR(attendance_date, 1, 7) AS month,
            COUNT(*) AS attendance_count
     FROM attendance_records
     GROUP BY month
     ORDER BY month DESC`
  );
  return rows;
}

function registerDebugAliases() {
  if (typeof window === 'undefined') {
    return;
  }

  window.printSqliteTables = async () => listAllTables();
  window.showSqliteTables = async () => listAllTables();
  window.viewAllDatabase = async () => listAllTables();
  window.checkWorkType = async () => checkWorkerTypes();
  window.checkWorkerType = async () => checkWorkerTypes();
}

export async function listAllTables() {
  const db = await getDatabase();
  const tables = queryAll(
    db,
    `SELECT name
     FROM sqlite_master
     WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
     ORDER BY name ASC`
  ).filter((table) => table.name !== 'work_types');

  const tableDetails = [];

  console.group('SQLite tables');
  for (const table of tables) {
    const rows = queryAll(db, `SELECT * FROM ${table.name}`);

    const detail = {
      tableName: table.name,
      rowCount: rows.length,
      columns: Object.keys(rows[0] || {}).join(', ')
    };

    tableDetails.push(detail);

    console.group(`Table: ${table.name}`);
    console.table(rows);
    console.log('Row count:', rows.length);
    console.groupEnd();
  }
  console.groupEnd();

  return tableDetails;
}

export async function checkWorkerTypes() {
  const db = await getDatabase();
  const workers = queryAll(
    db,
    `SELECT id, name, work_type
     FROM workers
     ORDER BY id ASC`
  );

  console.group('Worker types');
  console.table(workers);
  console.groupEnd();

  return workers;
}

export async function attachSQLiteDebugCommands() {
  registerDebugAliases();
}

registerDebugAliases();

async function getSqlModule() {
  if (typeof window !== 'undefined' && window.initSqlJs) {
    return window.initSqlJs({
      locateFile: (file) => `${window.location.origin}${process.env.PUBLIC_URL || ''}/${file}`
    });
  }

  throw new Error('SQLite runtime did not load');
}

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const SQL = await getSqlModule();
      let db;

      if (hasLocalStorage()) {
        const savedDatabase = window.localStorage.getItem(STORAGE_KEY);
        if (savedDatabase) {
          db = new SQL.Database(base64ToBytes(savedDatabase));
        }
      }

      if (!db) {
        db = new SQL.Database();
      }

      initializeSchema(db);
      return db;
    })();
  }

  return databasePromise;
}

export async function loadPersonsFromDb() {
  const db = await getDatabase();
  const workers = queryAll(db, 'SELECT * FROM workers ORDER BY id DESC');

  return workers.map((worker) => {
    const schedules = queryAll(
      db,
      `SELECT schedule_kind, schedule_key, start_time, end_time
       FROM worker_schedules
       WHERE worker_id = ?
       ORDER BY id ASC`,
      [worker.id]
    );

    const paperSelections = normalizePaperSelections(worker);

    const person = {
      id: worker.id,
      name: worker.name,
      gender: worker.gender || '',
      age: worker.age ?? '',
      contact: worker.contact || '',
      service: worker.service || '',
      pricePerQuantity: worker.price_per_quantity ?? '',
      pricePerHour: worker.price_per_hour ?? '',
      paperName: paperSelections.map((item) => item.name).join(', '),
      paperPrice: paperSelections.reduce((sum, item) => sum + Number(item.price || 0), 0),
      paperSelections,
      fixedSalary: worker.fixed_salary ?? 0,
      performanceRating: worker.performance_rating ?? 0,
      rating: worker.performance_rating ?? 0,
      totalSalary: worker.total_salary ?? 0,
      paidSalary: worker.paid_salary ?? 0,
      salaryCredit: worker.salary_credit ?? 0,
      unpaidBalance: worker.unpaid_balance ?? 0,
      loanBalance: worker.loan_balance ?? 0,
      worktype: worker.work_type,
      starttime: '',
      endtime: '',
      daysWithTime: {},
      datesWithTime: {},
      onceVisitDate: '',
      onceVisitMode: 'hour',
      onceVisitStartTime: '',
      onceVisitEndTime: ''
    };

    schedules.forEach((schedule) => {
      if (schedule.schedule_kind === 'weekday') {
        person.daysWithTime[schedule.schedule_key] = {
          starttime: schedule.start_time,
          endtime: schedule.end_time
        };
        return;
      }

      if (schedule.schedule_kind === 'date') {
        person.datesWithTime[schedule.schedule_key] = {
          starttime: schedule.start_time,
          endtime: schedule.end_time
        };
        return;
      }

      if (schedule.schedule_kind === 'onceVisit') {
        const [dateValue, modeValue] = String(schedule.schedule_key || '').split('|');
        person.onceVisitDate = dateValue || '';
        person.onceVisitMode = modeValue || 'hour';
        person.onceVisitStartTime = schedule.start_time || '';
        person.onceVisitEndTime = schedule.end_time || '';
        return;
      }

      person.starttime = schedule.start_time;
      person.endtime = schedule.end_time;
    });

    return person;
  });
}

export async function saveWorkerToDb(formData) {
  // Hardcoded pricing values
  const HARDCODED_PRICE_PER_HOUR = 500;
  const HARDCODED_PRICE_PER_KG = 200;
  const HARDCODED_NEWSPAPER_PRICE = 10;

  const db = await getDatabase();
  const now = new Date().toISOString();
  const isUpdate = formData.id != null;

  db.run('BEGIN TRANSACTION');

  try {
    const service = (formData.service || '').toLowerCase();
    const isMilkMan = service.includes('milk');
    const isHourlyService = !service.includes('newspap') && !service.includes('newspaper') && !isMilkMan;
    const isFixedOnceVisit = formData.worktype === 'onceVisit' && (formData.onceVisitMode || 'hour') === 'without';
    const persistPricePerHour = isHourlyService ? Number(formData.pricePerHour || HARDCODED_PRICE_PER_HOUR) : 0;
    const persistPricePerQuantity = isMilkMan
      ? Number(formData.pricePerQuantity || HARDCODED_PRICE_PER_KG)
      : (isFixedOnceVisit ? Number(formData.onceVisitAmount || formData.pricePerQuantity || 0) : 0);
    const paperSelections = Array.isArray(formData.paperSelections) && formData.paperSelections.length > 0
      ? formData.paperSelections
      : (formData.service === 'NewsPaper' && formData.paperName
        ? [{ name: formData.paperName, price: Number(formData.paperPrice || HARDCODED_NEWSPAPER_PRICE) }]
        : []);
    const persistPaperName = formData.service === 'NewsPaper' ? JSON.stringify(paperSelections) : null;
    const persistPaperPrice = formData.service === 'NewsPaper' ? paperSelections.reduce((sum, item) => sum + Number(item.price || 0), 0) : null;

    let workerId = null;
    if (isUpdate) {
      workerId = Number(formData.id);
      const existingWorker = queryOne(db, 'SELECT id FROM workers WHERE id = ?', [workerId]);
      if (!existingWorker) {
        throw new Error('Worker not found for update');
      }

      db.run(
        `UPDATE workers
         SET name = ?, contact = ?, gender = ?, age = ?, service = ?, price_per_quantity = ?, price_per_hour = ?, paper_name = ?, paper_price = ?, total_salary = ?, paid_salary = ?, salary_credit = ?, work_type = ?, fixed_salary = ?, performance_rating = ?
         WHERE id = ?`,
        [
          formData.name,
          formData.contact,
          formData.gender || '',
          formData.age ? Number(formData.age) : null,
          formData.service,
          persistPricePerQuantity,
          persistPricePerHour,
          persistPaperName,
          persistPaperPrice,
          Number(formData.totalSalary || 0),
          Number(formData.paidSalary || 0),
          Number(formData.salaryCredit || 0),
          formData.worktype,
          Number(formData.fixedSalary || 0),
          Number(formData.performanceRating || 0),
          workerId
        ]
      );

      db.run('DELETE FROM worker_schedules WHERE worker_id = ?', [workerId]);
    } else {
      db.run(
        `INSERT INTO workers (name, contact, gender, age, service, price_per_quantity, price_per_hour, paper_name, paper_price, total_salary, paid_salary, salary_credit, work_type, fixed_salary, performance_rating, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          formData.name,
          formData.contact,
          formData.gender || '',
          formData.age ? Number(formData.age) : null,
          formData.service,
          persistPricePerQuantity,
          persistPricePerHour,
          persistPaperName,
          persistPaperPrice,
          Number(formData.totalSalary || 0),
          Number(formData.paidSalary || 0),
          Number(formData.salaryCredit || 0),
          formData.worktype,
          Number(formData.fixedSalary || 0),
          Number(formData.performanceRating || 0),
          now
        ]
      );

      const lastInsertRow = queryOne(db, 'SELECT last_insert_rowid() AS id');
      workerId = lastInsertRow ? lastInsertRow.id : null;

      if (!workerId) {
        throw new Error('Failed to create worker record');
      }
    }

    if (formData.worktype === 'daily') {
      db.run(
        `INSERT INTO worker_schedules (worker_id, schedule_kind, schedule_key, start_time, end_time, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [workerId, 'time', 'default', formData.starttime, formData.endtime, now]
      );
    }

    if (formData.worktype === 'weekly' || formData.worktype === 'monthlyDays' || formData.worktype === 'hourly') {
      Object.entries(formData.daysWithTime || {}).forEach(([day, time]) => {
        db.run(
          `INSERT INTO worker_schedules (worker_id, schedule_kind, schedule_key, start_time, end_time, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [workerId, 'weekday', day, time.starttime, time.endtime, now]
        );
      });
    }

    if (formData.worktype === 'monthly' || formData.worktype === 'monthlyDays') {
      Object.entries(formData.datesWithTime || {}).forEach(([dateValue, time]) => {
        db.run(
          `INSERT INTO worker_schedules (worker_id, schedule_kind, schedule_key, start_time, end_time, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [workerId, 'date', String(dateValue), time.starttime, time.endtime, now]
        );
      });
    }

    if (formData.worktype === 'onceVisit') {
      const onceVisitKey = `${formData.onceVisitDate || ''}|${formData.onceVisitMode || 'hour'}`;
      db.run(
        `INSERT INTO worker_schedules (worker_id, schedule_kind, schedule_key, start_time, end_time, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [workerId, 'onceVisit', onceVisitKey, formData.onceVisitStartTime || '', formData.onceVisitEndTime || '', now]
      );
    }

    db.run('COMMIT');
    persistDatabase(db);

    return workerId;
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function saveAttendanceRecord({ workerId, attendanceDate, status, timeIn, timeOut, quantity, pricePerQuantity = null, pricePerHour = null, paper, isExtra = 0, extraScheduleId = null, extraAmount = null, extraPerHour = null, customDayAmount = null, absentPaymentStatus = 'unpaid' }) {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const safeQuantity = quantity !== undefined && quantity !== null ? quantity : null;
  const safePricePerQuantity = Number.isFinite(Number(pricePerQuantity)) ? Number(pricePerQuantity) : null;
  const safePricePerHour = Number.isFinite(Number(pricePerHour)) ? Number(pricePerHour) : null;
  const safeCustomDayAmount = Number.isFinite(Number(customDayAmount)) ? Number(customDayAmount) : null;

  // Only store paper info for workers whose service is NewsPaper and when a paper was explicitly selected
  const workerRow = queryOne(db, `SELECT service FROM workers WHERE id = ?`, [workerId]);
  const isNewspaperWorker = workerRow && workerRow.service === 'NewsPaper';
  let safePaper = null;
  if (isNewspaperWorker && paper) {
    if (typeof paper === 'string') {
      safePaper = paper;
    } else {
      try {
        safePaper = JSON.stringify(paper);
      } catch (e) {
        safePaper = null;
      }
    }
  }

  db.run('BEGIN TRANSACTION');

  try {
    // Use explicit INSERT or UPDATE instead of ON CONFLICT to avoid relying on upsert syntax
    const existing = queryOne(
      db,
      `SELECT id FROM attendance_records WHERE worker_id = ? AND attendance_date = ?`,
      [workerId, attendanceDate]
    );

    if (existing) {
      db.run(
        `UPDATE attendance_records
         SET status = ?, time_in = ?, time_out = ?, quantity = ?, price_per_quantity = ?, price_per_hour = ?, paper = ?, is_extra = ?, extra_schedule_id = ?, extra_amount = ?, extra_per_hour = ?, custom_day_amount = ?, absent_payment_status = ?, created_at = ?
         WHERE worker_id = ? AND attendance_date = ?`,
        [status, timeIn || '', timeOut || '', safeQuantity, safePricePerQuantity, safePricePerHour, safePaper, Number(isExtra || 0), extraScheduleId, extraAmount, extraPerHour, safeCustomDayAmount, absentPaymentStatus || 'unpaid', now, workerId, attendanceDate]
      );
    } else {
      db.run(
        `INSERT INTO attendance_records (worker_id, attendance_date, status, time_in, time_out, quantity, price_per_quantity, price_per_hour, paper, is_extra, extra_schedule_id, extra_amount, extra_per_hour, custom_day_amount, absent_payment_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [workerId, attendanceDate, status, timeIn || '', timeOut || '', safeQuantity, safePricePerQuantity, safePricePerHour, safePaper, Number(isExtra || 0), extraScheduleId, extraAmount, extraPerHour, safeCustomDayAmount, absentPaymentStatus || 'unpaid', now]
      );
    }

    db.run('COMMIT');
    persistDatabase(db);
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function getMarkedWorkerIdsForDate(attendanceDate) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    'SELECT worker_id FROM attendance_records WHERE attendance_date = ?',
    [attendanceDate]
  );

  return rows.map((row) => String(row.worker_id));
}

export async function updateWorkerSalaryInfo(workerId, { totalSalary, paidSalary, salaryCredit, loanBalance, unpaidBalance }) {
  const db = await getDatabase();

  const updates = [];
  const params = [];

  if (totalSalary !== undefined) {
    updates.push('total_salary = ?');
    params.push(Number(totalSalary || 0));
  }
  if (paidSalary !== undefined) {
    updates.push('paid_salary = ?');
    params.push(Number(paidSalary || 0));
  }
  if (salaryCredit !== undefined) {
    updates.push('salary_credit = ?');
    params.push(Number(salaryCredit || 0));
  }
  if (unpaidBalance !== undefined) {
    updates.push('unpaid_balance = ?');
    params.push(Number(unpaidBalance || 0));
  }
    if (loanBalance !== undefined) {
      updates.push('loan_balance = ?');
      params.push(Number(loanBalance || 0));
    }

  if (updates.length === 0) {
    return false;
  }

  params.push(workerId);

  db.run('BEGIN TRANSACTION');

  try {
    db.run(
      `UPDATE workers SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    db.run('COMMIT');
    persistDatabase(db);
    return true;
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function deleteWorkerById(workerId) {
  const db = await getDatabase();
  const id = Number(workerId);

  const existingWorker = queryOne(db, 'SELECT id FROM workers WHERE id = ?', [id]);
  if (!existingWorker) {
    return false;
  }

  db.run('BEGIN TRANSACTION');

  try {
    db.run('DELETE FROM workers WHERE id = ?', [id]);
    db.run('COMMIT');
    persistDatabase(db);
    return true;
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function logPayment(workerId, amount, paymentType = 'direct', notes = '', paymentDate = '') {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const paymentDateValue = String(paymentDate || today).trim();

  db.run(
    `INSERT INTO payment_history (worker_id, amount, payment_date, payment_type, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [workerId, Number(amount), paymentDateValue, paymentType, notes, now]
  );

  persistDatabase(db);
}

export async function getPaymentHistory(workerId) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT id, worker_id, amount, payment_date, payment_type, notes, created_at
     FROM payment_history
     WHERE worker_id = ?
     ORDER BY amount DESC, created_at DESC`,
    [workerId]
  );

  return rows;
}

export async function getLoansForWorker(workerId) {
  const db = await getDatabase();
  return queryAll(
    db,
    `SELECT id, worker_id, total_amount, remaining_balance, installment_count,
            installment_amount, frequency, start_date, next_due_date, status, notes, created_at
     FROM loans
     WHERE worker_id = ?
     ORDER BY created_at DESC`,
    [workerId]
  );
}

export async function getInstallmentsForLoan(loanId) {
  const db = await getDatabase();
  return queryAll(
    db,
    `SELECT id, loan_id, due_date, amount, paid_amount, status, payment_history_id, created_at
     FROM loan_installments
     WHERE loan_id = ?
     ORDER BY due_date ASC, id ASC`,
    [loanId]
  );
}

export async function getWorkerLoanBalance(workerId) {
  const db = await getDatabase();
  const row = queryOne(
    db,
    `SELECT COALESCE(SUM(remaining_balance), 0) AS loan_balance
     FROM loans
     WHERE worker_id = ? AND status = 'active'`,
    [workerId]
  );
  return Number(row?.loan_balance || 0);
}

export async function createDirectLoan(workerId, amount, notes = '') {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const safeAmount = Number(amount);
  const date = now.slice(0, 10);

  db.run(
    `INSERT INTO loans (worker_id, total_amount, remaining_balance, installment_count,
       installment_amount, frequency, start_date, next_due_date, status, notes, created_at)
     VALUES (?, ?, ?, 1, ?, 'one-time', ?, ?, 'active', ?, ?)`,
    [workerId, safeAmount, safeAmount, safeAmount, date, date, notes, now]
  );
  persistDatabase(db);
}

export async function createInstallmentLoan(workerId, amount, installmentCount, frequency = 'monthly', startDate, notes = '') {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const safeAmount = Number(amount);
  const count = Math.max(1, Math.floor(Number(installmentCount) || 1));
  const installmentAmount = Number((safeAmount / count).toFixed(2));
  const firstDate = startDate || now.slice(0, 10);
  const firstDueDate = new Date(`${firstDate}T00:00:00`);
  // Use the provided start date as the first due date. Subsequent installments
  // will be scheduled relative to this date (index 0 = startDate).

  db.run('BEGIN TRANSACTION');
  try {
    db.run(
      `INSERT INTO loans (worker_id, total_amount, remaining_balance, installment_count,
         installment_amount, frequency, start_date, next_due_date, status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [workerId, safeAmount, safeAmount, count, installmentAmount, frequency, firstDate, firstDueDate.toISOString().slice(0, 10), notes, now]
    );
    const loan = queryOne(db, 'SELECT last_insert_rowid() AS id');

    for (let index = 0; index < count; index += 1) {
      const dueDate = new Date(firstDueDate);
      if (frequency === 'weekly') {
        dueDate.setDate(dueDate.getDate() + index * 7);
      } else if (frequency === 'daily') {
        dueDate.setDate(dueDate.getDate() + index);
      } else {
        dueDate.setMonth(dueDate.getMonth() + index);
      }
      const rowAmount = index === count - 1
        ? Number((safeAmount - installmentAmount * (count - 1)).toFixed(2))
        : installmentAmount;
      db.run(
        `INSERT INTO loan_installments (loan_id, due_date, amount, paid_amount, status, created_at)
         VALUES (?, ?, ?, 0, 'due', ?)`,
        [loan.id, dueDate.toISOString().slice(0, 10), rowAmount, now]
      );
    }

    db.run('COMMIT');
    persistDatabase(db);
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function updateLoanInstallment(installmentId, amount, dueDate) {
  const db = await getDatabase();
  const safeAmount = Number(amount);
  const installment = queryOne(
    db,
    `SELECT id, loan_id, paid_amount FROM loan_installments WHERE id = ?`,
    [installmentId]
  );
  if (!installment) throw new Error('Loan installment not found');
  if (!Number.isFinite(safeAmount) || safeAmount < Number(installment.paid_amount || 0)) {
    throw new Error('Installment amount cannot be less than its paid amount');
  }

  const loan = queryOne(db, 'SELECT total_amount FROM loans WHERE id = ?', [installment.loan_id]);
  const allInstallments = queryAll(
    db,
    `SELECT id, amount, paid_amount
     FROM loan_installments
     WHERE loan_id = ?
     ORDER BY id ASC`,
    [installment.loan_id]
  );
  const otherInstallments = allInstallments.filter((row) => row.id !== installmentId);
  const adjustableInstallments = otherInstallments.filter(
    (row) => Number(row.paid_amount || 0) < Number(row.amount || 0)
  );
  const targetOtherTotal = Number(loan?.total_amount || 0) - safeAmount;

  if (targetOtherTotal < 0) {
    throw new Error('Installment total cannot exceed the loan total');
  }
  if (otherInstallments.length > 0 && adjustableInstallments.length === 0 && targetOtherTotal !== 0) {
    throw new Error('No unpaid installment is available to rebalance');
  }

  db.run('BEGIN TRANSACTION');
  try {
    db.run(
      `UPDATE loan_installments
        SET amount = ?, due_date = ?, status = CASE WHEN paid_amount >= ? THEN 'paid' ELSE 'due' END
       WHERE id = ?`,
      [safeAmount, dueDate, safeAmount, installmentId]
    );

    if (adjustableInstallments.length > 0) {
      const adjustable = adjustableInstallments[adjustableInstallments.length - 1];
      const fixedOtherTotal = otherInstallments
        .filter((row) => row.id !== adjustable.id)
        .reduce((sum, row) => sum + Number(row.amount || 0), 0);
      const adjustedAmount = Number((targetOtherTotal - fixedOtherTotal).toFixed(2));
      if (adjustedAmount < Number(adjustable.paid_amount || 0)) {
        throw new Error('The remaining installment cannot cover its paid amount');
      }
      db.run(
        `UPDATE loan_installments
         SET amount = ?, status = CASE WHEN paid_amount >= ? THEN 'paid' ELSE 'due' END
         WHERE id = ?`,
        [adjustedAmount, adjustedAmount, adjustable.id]
      );
    }

    const updatedLoan = queryOne(
      db,
      `SELECT COALESCE(SUM(amount - paid_amount), 0) AS remaining_balance
       FROM loan_installments WHERE loan_id = ?`,
      [installment.loan_id]
    );
    const remaining = Number(updatedLoan?.remaining_balance || 0);
    db.run(
      `UPDATE loans SET remaining_balance = ?, status = CASE WHEN ? <= 0 THEN 'paid' ELSE 'active' END
       WHERE id = ?`,
      [remaining, remaining, installment.loan_id]
    );

    db.run('COMMIT');
    persistDatabase(db);
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function recordLoanPayment(loanId, installmentId, workerId, amount, notes = '', paymentDate = '') {
  const db = await getDatabase();
  const safeAmount = Number(amount);
  const now = new Date().toISOString();
  const selectedPaymentDate = String(paymentDate || now.slice(0, 10)).trim();

  db.run('BEGIN TRANSACTION');
  try {
    const installment = queryOne(
      db,
      'SELECT amount, paid_amount FROM loan_installments WHERE id = ? AND loan_id = ?',
      [installmentId, loanId]
    );
    if (!installment) throw new Error('Loan installment not found');

    const paidAmount = Math.min(Number(installment.amount), Number(installment.paid_amount || 0) + safeAmount);
    const status = paidAmount >= Number(installment.amount) ? 'paid' : 'partial';
    db.run(
      `INSERT INTO payment_history (worker_id, amount, payment_date, payment_type, notes, created_at)
       VALUES (?, ?, ?, 'loan', ?, ?)`,
      [workerId, safeAmount, selectedPaymentDate, notes, now]
    );
    const payment = queryOne(db, 'SELECT last_insert_rowid() AS id');
    db.run(
      `UPDATE loan_installments SET paid_amount = ?, status = ?, payment_history_id = ? WHERE id = ?`,
      [paidAmount, status, payment.id, installmentId]
    );

    const loan = queryOne(
      db,
      `SELECT COALESCE(SUM(amount - paid_amount), 0) AS remaining_balance
       FROM loan_installments WHERE loan_id = ?`,
      [loanId]
    );
    const remaining = Number(loan?.remaining_balance || 0);
    db.run(
      `UPDATE loans SET remaining_balance = ?, status = CASE WHEN ? <= 0 THEN 'paid' ELSE 'active' END
       WHERE id = ?`,
      [remaining, remaining, loanId]
    );

    db.run('COMMIT');
    persistDatabase(db);
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function saveExtraSchedule({ workerId, attendanceDate, startTime = '', endTime = '', perHour = 0, calculatedAmount = null, notes = '' }) {
  const db = await getDatabase();
  const now = new Date().toISOString();

  db.run('BEGIN TRANSACTION');
  try {
    db.run(
      `INSERT INTO extra_schedules (worker_id, attendance_date, start_time, end_time, per_hour, calculated_amount, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [workerId, attendanceDate, startTime || '', endTime || '', Number(perHour || 0), calculatedAmount, notes || '', now]
    );

    db.run('COMMIT');
    persistDatabase(db);
    const row = queryOne(db, 'SELECT last_insert_rowid() AS id');
    return row ? row.id : null;
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}

export async function getExtraSchedulesForDate(attendanceDate) {
  const db = await getDatabase();
  const rows = queryAll(
    db,
    `SELECT id, worker_id, attendance_date, start_time, end_time, per_hour, calculated_amount, notes
     FROM extra_schedules
     WHERE attendance_date = ?`,
    [attendanceDate]
  );

  return rows;
}

export async function getExtraScheduleForWorkerAndDate(workerId, attendanceDate) {
  const db = await getDatabase();
  const row = queryOne(
    db,
    `SELECT id, worker_id, attendance_date, start_time, end_time, per_hour, calculated_amount, notes
     FROM extra_schedules
     WHERE worker_id = ? AND attendance_date = ? LIMIT 1`,
    [workerId, attendanceDate]
  );
  return row;
}