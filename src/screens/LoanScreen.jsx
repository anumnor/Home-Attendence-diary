import React, { useEffect, useState } from 'react';
import '../styles/ViewAllScreen.css';
import {
  createDirectLoan,
  createInstallmentLoan,
  getInstallmentsForLoan,
  getLoansForWorker,
  getWorkerLoanBalance,
  recordLoanPayment,
  updateLoanInstallment
} from '../data/sqliteDb';
import { validateLoanAmount } from '../utils/dynamic';

function formatDate(dateString) {
  if (!dateString) return 'N/A';
  const date = new Date(`${dateString}T00:00:00`);
  return Number.isNaN(date.getTime()) ? dateString : date.toLocaleDateString();
}

export default function LoanScreen({ persons, initialPerson, goBack }) {
  const [selectedPersonId, setSelectedPersonId] = useState(() => (
    initialPerson ? String(initialPerson.id) : ''
  ));
  const [loanMode, setLoanMode] = useState('direct');
  const [loanAmount, setLoanAmount] = useState('');
  const [installmentCount, setInstallmentCount] = useState('1');
  const [loanFrequency, setLoanFrequency] = useState('monthly');
  const [loanStartDate, setLoanStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loanSchedules, setLoanSchedules] = useState([]);
  const [editedInstallments, setEditedInstallments] = useState({});
  const [loanBalance, setLoanBalance] = useState(0);
  const [message, setMessage] = useState('');
  const [loanLimitMode, setLoanLimitMode] = useState('none');
  const [loanLimitAmount, setLoanLimitAmount] = useState('');

  const selectedPerson = persons.find((person) => String(person.id) === String(selectedPersonId));

  const loadLoanSchedules = async (workerId = selectedPersonId) => {
    if (!workerId) {
      setLoanSchedules([]);
      setLoanBalance(0);
      return;
    }

    const loans = await getLoansForWorker(workerId);
    const schedules = await Promise.all(loans.map(async (loan) => ({
      ...loan,
      installments: await getInstallmentsForLoan(loan.id)
    })));
    setLoanSchedules(schedules);
    setLoanBalance(await getWorkerLoanBalance(workerId));
  };

  useEffect(() => {
    setMessage('');
    loadLoanSchedules().catch((error) => {
      console.error('Failed to load loan schedules:', error);
      setMessage('Failed to load loan schedules.');
    });
  }, [selectedPersonId]);

  const handlePersonChange = (event) => {
    setSelectedPersonId(event.target.value);
    setEditedInstallments({});
  };

  const handleCreateLoan = async (event) => {
    event.preventDefault();
    const amount = Number(loanAmount);
    if (!selectedPersonId) {
      setMessage('Select a person first.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage('Enter a valid loan amount.');
      return;
    }

    const validation = validateLoanAmount(amount, selectedPerson, {
      mode: loanLimitMode,
      fixedAmount: loanLimitAmount
    });

    if (!validation.allowed) {
      setMessage(validation.message);
      return;
    }

    try {
      if (loanMode === 'direct') {
        await createDirectLoan(selectedPersonId, amount, 'Direct loan');
        setMessage('Direct loan added.');
      } else {
        const count = Number(installmentCount);
        if (!Number.isInteger(count) || count < 1) {
          setMessage('Enter a valid installment count.');
          return;
        }
        await createInstallmentLoan(selectedPersonId, amount, count, loanFrequency, loanStartDate, 'Installment loan');
        setMessage('Installment loan added.');
      }
      setLoanAmount('');
      await loadLoanSchedules();
    } catch (error) {
      console.error('Failed to create loan:', error);
      setMessage('Failed to create loan.');
    }
  };

  const updateEditedInstallment = (id, field, value) => {
    setEditedInstallments((current) => ({
      ...current,
      [id]: { ...(current[id] || {}), [field]: value }
    }));
  };

  const saveInstallment = async (installment) => {
    const changes = editedInstallments[installment.id] || {};
    const amount = Number(changes.amount ?? installment.amount);
    const dueDate = changes.dueDate || installment.due_date;
    if (!Number.isFinite(amount) || amount < 0 || !dueDate) {
      setMessage('Enter a valid installment amount and due date.');
      return;
    }

    try {
      await updateLoanInstallment(installment.id, amount, dueDate);
      await loadLoanSchedules();
      setEditedInstallments((current) => {
        const next = { ...current };
        delete next[installment.id];
        return next;
      });
      setMessage('Installment updated.');
    } catch (error) {
      console.error('Failed to update installment:', error);
      setMessage('Failed to update installment.');
    }
  };

  const payInstallment = async (loan, installment) => {
    const amount = Number(installment.amount) - Number(installment.paid_amount || 0);
    try {
      await recordLoanPayment(loan.id, installment.id, selectedPersonId, amount, 'Installment payment');
      await loadLoanSchedules();
      setMessage('Installment payment recorded.');
    } catch (error) {
      console.error('Failed to record installment payment:', error);
      setMessage('Failed to record installment payment.');
    }
  };

  return (
    <div className="screen">
      <div className="viewall-top-actions">
        <button className="btn-secondary" onClick={goBack}>← Back</button>
      </div>

      <div className="viewall-header">
        <h2>Advance / Installment Loan</h2>
        <p>Select a person to add and manage their loan schedules.</p>
      </div>

      <div className="loan-payment-card">
        <label htmlFor="loan-person"><strong>Select Person</strong></label>
        <select id="loan-person" value={selectedPersonId} onChange={handlePersonChange}>
          <option value="">Choose a person</option>
          {persons.map((person) => (
            <option key={person.id} value={person.id}>{person.name} - {person.service}</option>
          ))}
        </select>

        {selectedPerson && <p className="person-count">Selected: {selectedPerson.name}</p>}

        <form onSubmit={handleCreateLoan}>
          <div className="loan-mode-row">
            <label><input type="radio" checked={loanMode === 'direct'} onChange={() => setLoanMode('direct')} /> Direct Loan</label>
            <label><input type="radio" checked={loanMode === 'installment'} onChange={() => setLoanMode('installment')} /> Installment</label>
          </div>

          <input
            type="number"
            min="0"
            step="0.01"
            value={loanAmount}
            onChange={(event) => setLoanAmount(event.target.value)}
            placeholder="Enter loan amount"
            disabled={!selectedPerson}
          />

          <div className="loan-installment-fields">
            <select value={loanLimitMode} onChange={(event) => setLoanLimitMode(event.target.value)}>
              <option value="none">No loan limit</option>
              <option value="fixed">Fixed maximum amount</option>
              <option value="salary3x">3x salary</option>
            </select>
            {loanLimitMode === 'fixed' && (
              <input
                type="number"
                min="0"
                step="0.01"
                value={loanLimitAmount}
                onChange={(event) => setLoanLimitAmount(event.target.value)}
                placeholder="Maximum allowed loan"
              />
            )}
          </div>
          

          {selectedPerson && loanLimitMode === 'salary3x' && (
            <p className="person-count">
              Max allowed for this worker: PKR {validateLoanAmount(1, selectedPerson, { mode: loanLimitMode }).limit.toFixed(0)}
            </p>
          )}

          {loanMode === 'installment' && (
            <div className="loan-installment-fields">
              <input type="number" min="1" value={installmentCount} onChange={(event) => setInstallmentCount(event.target.value)} placeholder="Installments" />
              <select value={loanFrequency} onChange={(event) => setLoanFrequency(event.target.value)}>
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="daily">Daily</option>
              </select>
              <input type="date" value={loanStartDate} onChange={(event) => setLoanStartDate(event.target.value)} />
            </div>
          )}

          <button type="submit" className="btn-add-person" disabled={!selectedPerson}>
            {loanMode === 'direct' ? 'Add Direct Loan' : 'Add Installment Loan'}
          </button>
        </form>

        {message && <p className="salary-message">{message}</p>}
      </div>

      {selectedPerson && (
        <div className="loan-payment-card">
          <h3>Loan Schedules</h3>
          <p className="person-count">{selectedPerson.name} - Remaining: PKR {loanBalance.toFixed(0)}</p>

          {loanSchedules.length === 0 ? <p>No loan schedules for this person.</p> : (
            <div className="loan-schedule-list">
              {loanSchedules.map((loan) => (
                <div key={loan.id} className="loan-schedule-item">
                  <div className="person-header">
                    <strong>{loan.frequency === 'one-time' ? 'Direct Loan' : 'Installment Loan'}</strong>
                    <span>{loan.status}</span>
                  </div>
                  <p>Total: PKR {Number(loan.total_amount).toFixed(0)} | Remaining: PKR {Number(loan.remaining_balance).toFixed(0)}</p>
                  {loan.installments.map((installment) => {
                    const edit = editedInstallments[installment.id];
                    return (
                      <div key={installment.id} className="loan-installment-row">
                        {edit ? (
                          <>
                            <input type="date" value={edit.dueDate || installment.due_date} onChange={(event) => updateEditedInstallment(installment.id, 'dueDate', event.target.value)} />
                            <input type="number" min="0" step="0.01" value={edit.amount ?? installment.amount} onChange={(event) => updateEditedInstallment(installment.id, 'amount', event.target.value)} />
                            <button onClick={() => saveInstallment(installment)}>Save</button>
                            <button onClick={() => setEditedInstallments((current) => { const next = { ...current }; delete next[installment.id]; return next; })}>Cancel</button>
                          </>
                        ) : (
                          <>
                            <span>{formatDate(installment.due_date)} - PKR {Number(installment.amount).toFixed(0)} ({installment.status})</span>
                            <button onClick={() => setEditedInstallments((current) => ({ ...current, [installment.id]: { dueDate: installment.due_date, amount: installment.amount } }))}>Edit</button>
                            {installment.status !== 'paid' && <button onClick={() => payInstallment(loan, installment)}>Pay Installment</button>}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}