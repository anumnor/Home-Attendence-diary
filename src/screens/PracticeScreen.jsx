import React, { useState } from 'react';
import '../styles/ViewAllScreen.css';
import { getWorkersWithWeeklyWorkType, getWeeklyMilkerWorkers, getWorkersOlderThan30, getWorkersWithLoanBalance, getWorkersWithContactPrefix, getTotalPaymentPerWorker, getPaymentCountByMonth, getWorkersSalarySummary, getMonthlySalaryReport, getTotalWorkerCount, getAverageHourlyPrice, getWorkerWithMaxFixedSalary, getWorkerCountByServiceType, getServicesWithMoreThanWorkers, getAttendanceCountsByWorker, getAttendanceRecordsForMonth, getAttendanceRecordsForDateRange, getWorkersPresentOnSunday, getAttendancePercentageByWorker, getMonthlyAttendanceTotals, getWorkersWithAbsentDaysMoreThan, getWorkersWithPaymentAbove } from '../data/sqliteDb';

export default function PracticeScreen({ goBack }) {
  const [data, setData] = useState([]);
  const [view, setView] = useState('');
  const [error, setError] = useState('');

  const handleWeeklyWorkers = async () => {
      const result = await getWorkersWithWeeklyWorkType();
      setData(result);
  };

  const handleWeeklyMilkers = async () => {
      const result = await getWeeklyMilkerWorkers();
      setData(result);
  };

  const handleWorkersOlderThan30 = async () => {
      const result = await getWorkersOlderThan30();
      setData(result);
  };

  const handleWorkersWithLoanBalance = async () => {
      const result = await getWorkersWithLoanBalance();
      setData(result);
  };

  const handleWorkersWithContactPrefix = async () => {
      const result = await getWorkersWithContactPrefix('03');
      setData(result);
      setView('contactPrefix');
  };

  const handleTotalPaymentPerWorker = async () => {
      const result = await getTotalPaymentPerWorker();
      setData(result);
      setView('payments');
  };

  const handleTotalWorkerCount = async () => {
      const result = await getTotalWorkerCount();
      setData(result);
      setView('totalWorkerCount');
  };

  const handleWorkerWithMaxFixedSalary = async () => {
      const result = await getWorkerWithMaxFixedSalary();
      setData(result);
      setView('maxFixedSalary');
  };

  const handleAverageHourlyPrice = async () => {
      const result = await getAverageHourlyPrice();
      setData(result);
      setView('avgPricePerHour');
  };

  const handleMonthlySalaryReport = async () => {
      const monthKey = window.prompt('Enter month in YYYY-MM format (e.g. 2024-01):');
      if (!monthKey || !/^[0-9]{4}-[0-9]{2}$/.test(monthKey)) {
        setError('Please enter a valid month in YYYY-MM format.');
        return;
      }
      setError('');
      const result = await getMonthlySalaryReport(monthKey);
      setData(result);
      setView('monthlySalaryReport');
  };

  const handleWorkerSalarySummary = async () => {
      const result = await getWorkersSalarySummary();
      setData(result);
      setView('salarySummary');
  };

  const handlePaymentCountForMonth = async () => {
      const monthKey = window.prompt('Enter month in YYYY-MM format (e.g. 2024-01):');
      if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) {
        setError('Please enter a valid month in YYYY-MM format.');
        return;
      }
      setError('');
      const result = await getPaymentCountByMonth(monthKey);
      setData(result);
      setView('paymentMonthCount');
  };

  const handleWorkerCountByServiceType = async () => {
      const result = await getWorkerCountByServiceType();
      setData(result);
      setView('serviceCounts');
  };

  const handleServicesWithMoreThanThreeWorkers = async () => {
      const result = await getServicesWithMoreThanWorkers(3);
      setData(result);
      setView('serviceCountsAbove3');
  };

  const handleWorkersWithPaymentAbove5000 = async () => {
      const result = await getWorkersWithPaymentAbove(5000);
      setData(result);
      setView('paymentAbove5000');
  };

  const handleAttendanceCountsByWorker = async () => {
      const result = await getAttendanceCountsByWorker();
      setData(result);
      setView('attendanceCounts');
  };

  const handleWorkerPresentTotals = async () => {
      const result = await getAttendanceCountsByWorker();
      setData(result);
      setView('presentTotals');
  };

  const handleAttendanceRecordsForMonth = async () => {
      const monthKey = window.prompt('Enter month in YYYY-MM format (e.g. 2024-01):');
      if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) {
        setError('Please enter a valid month in YYYY-MM format.');
        return;
      }
      setError('');
      const result = await getAttendanceRecordsForMonth(monthKey);
      setData(result);
      setView('attendanceMonth');
  };

  const handleAttendanceRecordsForRange = async () => {
      const startDate = window.prompt('Enter start date in YYYY-MM-DD format:');
      if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        setError('Please enter a valid start date in YYYY-MM-DD format.');
        return;
      }
      const endDate = window.prompt('Enter end date in YYYY-MM-DD format:');
      if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        setError('Please enter a valid end date in YYYY-MM-DD format.');
        return;
      }
      if (endDate < startDate) {
        setError('End date must be the same or after the start date.');
        return;
      }
      setError('');
      const result = await getAttendanceRecordsForDateRange(startDate, endDate);
      setData(result);
      setView('attendanceRange');
  };

  const handleSundayPresentWorkers = async () => {
      const result = await getWorkersPresentOnSunday();
      setData(result);
      setView('sundayPresent');
  };

  const handleWorkersWithAbsentDaysMoreThanFive = async () => {
      const result = await getWorkersWithAbsentDaysMoreThan(5);
      setData(result);
      setView('absentMoreThan5');
  };

  const handleMonthlyAttendanceTotals = async () => {
      const result = await getMonthlyAttendanceTotals();
      setData(result);
      setView('monthlyAttendance');
  };

  const handleSortByAgeAsc = () => {
    setData((prev) => [...prev].sort((a, b) => (Number(a.age) || 0) - (Number(b.age) || 0)));
  };

  const handleSortByAgeDesc = () => {
    setData((prev) => [...prev].sort((a, b) => (Number(b.age) || 0) - (Number(a.age) || 0)));
  };

  const handleClear = () => {
    setData([]);
  };

  return (
    <div className="screen">
      <button className="btn-secondary" onClick={goBack}>← Back</button>

      <div className="viewall-header">
        <h2>Practice Screen</h2>
        <p>Use this screen for experiments, prototypes, or testing new features.</p>
      </div>

      <div className="viewall-filter-row">
        <button className="btn-secondary" onClick={() => window.alert('asdasdasd')}>Show alert</button>
        {/* <button
  className="btn-secondary"
  onClick={() => {
    if (window.confirm('Are you sure you want to test this?')) {
      window.alert('Confirmed!');
      handleWeeklyWorkers();
    }
  }}
> 
  Show confirm
</button> */}


        <button className="btn-secondary" onClick={handleWeeklyWorkers}>Show weekly by asc</button>
        <button className="btn-secondary" onClick={handleWeeklyMilkers}>Show milkers</button>
        <button className="btn-secondary" onClick={handleWorkersOlderThan30}>Show age &gt; 30</button>
        <button className="btn-secondary" onClick={handleWorkersWithLoanBalance}>Show advance holders</button>
        <button className="btn-secondary" onClick={handleWorkersWithContactPrefix}>Show contact starts 03</button>
        <button className="btn-secondary" onClick={handleTotalPaymentPerWorker}>Show total payments</button>
        <button className="btn-secondary" onClick={handleTotalWorkerCount}>Total workers</button>
        <button className="btn-secondary" onClick={handleWorkerWithMaxFixedSalary}>Max fixed salary worker</button>
        <button className="btn-secondary" onClick={handleAverageHourlyPrice}>Average hourly price</button>
        <button className="btn-secondary" onClick={handleMonthlySalaryReport}>Monthly salary report</button>
        <button className="btn-secondary" onClick={handleWorkerSalarySummary}>Worker salary summary</button>
        <button className="btn-secondary" onClick={handlePaymentCountForMonth}>Payments this month</button>
        <button className="btn-secondary" onClick={handleWorkersWithPaymentAbove5000}>Show payments &gt; 5000</button>
        <button className="btn-secondary" onClick={handleWorkerCountByServiceType}>Workers by service</button>
        <button className="btn-secondary" onClick={handleServicesWithMoreThanThreeWorkers}>Services with &gt; 3 workers</button>
        <button className="btn-secondary" onClick={handleWorkersWithAbsentDaysMoreThanFive}>Absent &gt; 5 days</button>
        <button className="btn-secondary" onClick={handleAttendanceRecordsForMonth}>Attendance for month</button>
        <button className="btn-secondary" onClick={handleAttendanceRecordsForRange}>Attendance date range</button>
        <button className="btn-secondary" onClick={handleSundayPresentWorkers}>Sunday present workers</button>
        <button className="btn-secondary" onClick={handleWorkerPresentTotals}>Worker present totals</button>
        <button className="btn-secondary" onClick={handleAttendanceCountsByWorker}>Attendance counts</button>
        <button className="btn-secondary" onClick={handleMonthlyAttendanceTotals}>Monthly attendance</button>
        <button className="btn-secondary" onClick={handleSortByAgeAsc}>Sort age asc</button>
        <button className="btn-secondary" onClick={handleSortByAgeDesc}>Sort age desc</button>
        <button className="btn-secondary" onClick={handleClear}>Clear</button>
      </div>

      <div className="practice-card">


        {data.length > 0 ? (
          <div className="persons-list">


            {view === 'payments' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">Total PKR {Number(row.total_payment || 0).toFixed(2)}</span>
                </div>
                <div className="person-details">
                  <p><strong>Phone:</strong> {row.contact || 'N/A'}</p>
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                  <p><strong>Payment Count:</strong> {row.payment_count || 0}</p>
                </div>
              </div>
        
    
    )) : view === 'paymentAbove5000' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">Total PKR {Number(row.total_payment || 0).toFixed(2)}</span>
                </div>
                <div className="person-details">
                  <p><strong>Phone:</strong> {row.contact || 'N/A'}</p>
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                  <p><strong>Payment Count:</strong> {row.payment_count || 0}</p>
                </div>
              </div>
            )) 
            
            
            : view === 'salarySummary' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">Remaining PKR {Number(row.remaining_salary || 0).toFixed(2)}</span>
                </div>
                <div className="person-details">
                  <p><strong>Total Salary:</strong> PKR {Number(row.total_salary || 0).toFixed(2)}</p>
                  <p><strong>Paid Salary:</strong> PKR {Number(row.paid_salary || 0).toFixed(2)}</p>
                </div>
              </div>
            ))
            
            
             : view === 'maxFixedSalary' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">PKR {Number(row.fixed_salary || 0).toFixed(2)}</span>
                </div>
                <div className="person-details">
                  <p><strong>Phone:</strong> {row.contact || 'N/A'}</p>
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                   <p><strong>Age:</strong> {row.age || 'N/A'}</p>

                </div>
                
              </div>
            ))
            
            
             : view === 'monthlySalaryReport' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">Paid PKR {Number(row.paid_in_month || 0).toFixed(2)}</span>
                </div>
                <div className="person-details">
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                  <p><strong>Total Salary:</strong> PKR {Number(row.total_salary || 0).toFixed(2)}</p>
                  <p><strong>Remaining:</strong> PKR {Number(row.remaining_salary || 0).toFixed(2)}</p>
                </div>
              </div>
            ))
            
            
             : view === 'avgPricePerHour' ? data.map((row, index) => (
              <div key={`avg-${index}`} className="person-card">
                <div className="person-header detail-title">
                  <h3>Average hourly price</h3>
                  <span className="frequency-badge">PKR {Number(row.avg_price_per_hour || 0).toFixed(2)}</span>
                </div>
              </div>
            ))
            
            
             : view === 'paymentMonthCount' ? data.map((row, index) => (
              <div key={`${row.month}-${index}`} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.month}</h3>
                  <span className="frequency-badge">{row.payment_count || 0} payments</span>
                </div>
                <div className="person-details">
                  <p><strong>Total Paid:</strong> PKR {Number(row.total_paid || 0).toFixed(2)}</p>
                </div>
              </div>
            

            
            
            
            )) : view === 'serviceCountsAbove3' ? data.map((row, index) => (
              <div key={`${row.service || 'unknown'}-${index}`} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.service || 'Unknown'}</h3>
                  <span className="frequency-badge">{row.worker_count}</span>
                </div>
              </div>
            
            
            
            
            )) : view === 'serviceCounts' ? data.map((row, index) => (
              <div key={`${row.service || 'unknown'}-${index}`} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.service || 'Unknown'}</h3>
                  <span className="frequency-badge">{row.worker_count}</span>
                </div>
              </div>
            
            
            
            
            )) : view === 'attendanceMonth' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">{row.attendance_date}</span>
                </div>
                <div className="person-details">
                  <p><strong>Status:</strong> {row.status}</p>
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                </div>
              </div>
            
            
            
            )) : view === 'presentTotals' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">Present {row.present_count}</span>
                </div>
              </div>
            
            
            )) : view === 'attendanceRange' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">{row.attendance_date}</span>
                </div>
                <div className="person-details">
                  <p><strong>Status:</strong> {row.status}</p>
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                </div>
              </div>
            
            
            
            )) : view === 'sundayPresent' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">{row.attendance_date}</span>
                </div>
                <div className="person-details">
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                  <p><strong>Status:</strong> Present</p>
                </div>
              </div>
            
            
            )) : view === 'absentMoreThan5' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">{row.attendance_date}</span>
                </div>
                <div className="person-details">
                  <p><strong>Status:</strong> {row.status}</p>
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                </div>
              </div>
            
            
            
            )) : view === 'absentMoreThan5' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">Absent {row.absent_count} days</span>
                </div>
                <div className="person-details">
                  <p><strong>Service:</strong> {row.service || 'N/A'}</p>
                </div>
              </div>
            
            
            
            )) : view === 'attendanceCounts' ? data.map((row) => (
              <div key={row.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{row.name}</h3>
                  <span className="frequency-badge">Present {row.present_count} / Absent {row.absent_count}</span>
                </div>
              </div>



)) : data.map((worker) => (
              <div key={worker.id} className="person-card">
                <div className="person-header detail-title">
                  <h3>{worker.name}</h3>
                  <span className="frequency-badge">{worker.work_type}</span>
                </div>
                <div className="person-details">
                  <p><strong>Age:</strong> {worker.age || 'N/A'}</p>
                  <p><strong>Phone:</strong> {worker.contact || 'N/A'}</p>
                  <p><strong>Service:</strong> {worker.service || 'N/A'}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p>No weekly workers loaded yet.</p>
        )}
      </div>
    </div>
  );
}
