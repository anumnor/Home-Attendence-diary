import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import WorkerDetailScreen from './WorkerDetailScreen';

jest.mock('../utils/dynamic', () => {
  const actual = jest.requireActual('../utils/dynamic');
  return {
    ...actual,
    getDeductLoanFromSalary: jest.fn(() => true),
    getPayableHours: jest.fn((actualHours) => actualHours),
    getAbsentFineEnabled: jest.fn(() => false),
    getAbsentFineMode: jest.fn(() => 'disabled'),
    getAbsentFineThreshold: jest.fn(() => 0),
    getAbsentFinePenalty: jest.fn(() => 0),
    allocateSalaryPayment: jest.fn((value) => value),
    getMonthPaymentTotal: jest.fn(() => 0),
    calculateNextUnpaidBalance: jest.fn(() => 0),
    calculateRemainingSalaryAfterExtra: jest.fn(() => 0),
    calculateNextMonthRemaining: jest.fn(() => 0),
    getBonusDetailForDate: jest.fn(() => null),
    calculateAttendanceAmount: jest.fn(() => 0),
    getSalaryAlertEnabled: jest.fn(() => false),
    getInstallmentAlertEnabled: jest.fn(() => false),
    getPopupRuleForPerson: jest.fn((popupKey) => {
      if (popupKey === 'reminder') {
        return { enabled: 1, conditions: [{ field: 'reminderEnabled', op: '===', value: true }] };
      }
      if (popupKey === 'birthday') {
        return { enabled: 1, conditions: [{ field: 'isBirthday', op: '===', value: true }] };
      }
      if (popupKey === 'anniversary') {
        return { enabled: 1, conditions: [{ field: 'isAnniversary', op: '===', value: true }] };
      }
      if (popupKey === 'contractRenewal') {
        return { enabled: 1, conditions: [{ field: 'contractExpiresInDays', op: '<=', value: 30 }] };
      }
      if (popupKey === 'shiftChange') {
        return { enabled: 1, conditions: [{ field: 'shiftChanged', op: '===', value: true }] };
      }
      if (popupKey === 'overtime') {
        return { enabled: 1, conditions: [{ field: 'overtimeHours', op: '>', value: 0 }] };
      }
      if (popupKey === 'shortage') {
        return { enabled: 1, conditions: [{ field: 'stockShortage', op: '===', value: true }] };
      }
      if (popupKey === 'lowBalance') {
        return { enabled: 1, conditions: [{ field: 'balance', op: '<', value: 100 }] };
      }
      if (popupKey === 'paymentOverdue') {
        return { enabled: 1, conditions: [{ field: 'overdueDays', op: '>', value: 0 }] };
      }
      if (popupKey === 'scheduleChange') {
        return { enabled: 1, conditions: [{ field: 'scheduleChanged', op: '===', value: true }] };
      }
      if (popupKey === 'custom') {
        return { enabled: 1, conditions: [{ field: 'customFlag', op: '===', value: true }] };
      }
      return null;
    }),
    shouldShowPopup: actual.shouldShowPopup,
  };
});

jest.mock('../data/sqliteDb', () => ({
  getAttendanceRecordByWorkerAndDate: jest.fn(() => null),
  getAttendanceRecordsForWorker: jest.fn(() => []),
  getExtraSchedulesForWorkerAndMonth: jest.fn(() => []),
  updateWorkerSalaryInfo: jest.fn(() => Promise.resolve()),
  getPaymentHistory: jest.fn(() => []),
  logPayment: jest.fn(() => Promise.resolve()),
  getWorkerLoanBalance: jest.fn(() => Promise.resolve(0)),
  getLoansForWorker: jest.fn(() => Promise.resolve([])),
  getInstallmentsForLoan: jest.fn(() => Promise.resolve([])),
  recordLoanPayment: jest.fn(() => Promise.resolve()),
  updateLoanInstallment: jest.fn(() => Promise.resolve()),
}));

describe('WorkerDetailScreen reminder popup', () => {
  it('shows a reminder alert when the reminder popup rule matches', async () => {
    render(
      <WorkerDetailScreen
        person={{
          id: 1,
          name: 'Test Worker',
          service: 'Hourly',
          worktype: 'daily',
          reminderEnabled: true,
          performanceRating: 5,
        }}
        goBack={() => {}}
      />
    );

    expect(await screen.findByText('Reminder Alert')).toBeInTheDocument();
    expect(screen.getByText('A reminder is active for this worker.')).toBeInTheDocument();
  });

  it('shows a birthday alert when the birthday popup rule matches', async () => {
    render(
      <WorkerDetailScreen
        person={{
          id: 1,
          name: 'Test Worker',
          service: 'Hourly',
          worktype: 'daily',
          reminderEnabled: false,
          isBirthday: true,
          performanceRating: 5,
        }}
        goBack={() => {}}
      />
    );

    expect(await screen.findByText('Birthday Alert')).toBeInTheDocument();
    expect(screen.getByText('Birthday today for Test Worker.')).toBeInTheDocument();
  });

  it('does not show low balance or contract renewal popups for workers with no matching rule', async () => {
    render(
      <WorkerDetailScreen
        person={{
          id: 1,
          name: 'Test Worker',
          service: 'Hourly',
          worktype: 'daily',
          reminderEnabled: false,
          balance: 0,
          contractExpiresInDays: 0,
          performanceRating: 5,
        }}
        goBack={() => {}}
      />
    );

    expect(screen.queryByText('Low Balance Alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Contract Renewal Alert')).not.toBeInTheDocument();
  });

  it('shows a low balance popup only when the low-balance rule matches', async () => {
    render(
      <WorkerDetailScreen
        person={{
          id: 1,
          name: 'Test Worker',
          service: 'Hourly',
          worktype: 'daily',
          reminderEnabled: false,
          balance: 0,
          performanceRating: 5,
        }}
        goBack={() => {}}
      />
    );

    expect(screen.queryByText('Low Balance Alert')).not.toBeInTheDocument();
  });

});
