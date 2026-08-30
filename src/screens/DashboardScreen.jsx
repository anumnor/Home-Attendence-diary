import React from 'react';
import '../styles/DashboardScreen.css';

function DashboardScreen({
  goToAddPerson,
  goToAttendance,
  goToViewAll,
  goToSalaryReport,
  goToPractice,
  goTolatest,
  goTolatest1,
  totalExpense,
}) {
  return (
    <div className="dashboard-screen">
      <div className="dashboard-container">
        <h1 className="dashboard-title">Home Diary</h1>

        <p className="dashboard-subtitle">
          Manage your services and attendance
        </p>

        <div className="dashboard-grid">
          <button
            type="button"
            className="dashboard-btn add-person-btn"
            onClick={() => goToAddPerson()}
          >
            <span className="btn-icon">➕</span>
            <span className="btn-label">Add Person</span>
            <span className="btn-desc">Create a new service</span>
          </button>

          <button
            type="button"
            className="dashboard-btn attendance-btn"
            onClick={goToAttendance}
          >
            <span className="btn-icon">📅</span>
            <span className="btn-label">Attendance</span>
            <span className="btn-desc">Mark attendance &amp; hours</span>
          </button>

          <button
            type="button"
            className="dashboard-btn view-all-btn"
            onClick={goToViewAll}
          >
            <span className="btn-icon">👥</span>
            <span className="btn-label">View All Persons</span>
            <span className="btn-desc">See all services</span>
          </button>

          <button
            type="button"
            className="dashboard-btn practice-btn"
            onClick={goToPractice}
          >
            <span className="btn-icon">🧪</span>
            <span className="btn-label">Practice</span>
            <span className="btn-desc">Open practice mode</span>
          </button>


          <button
            type="button"
            className="dashboard-btn practice-btn"
            onClick={goTolatest}
          >
            <span className="btn-icon">🧪</span>
            <span className="btn-label">Show New Workers First</span>
            <span className="btn-desc">New Workers</span>
          </button>




           <button
            type="button"
            className="dashboard-btn practice-btn"
            onClick={goTolatest1}
          >
            <span className="btn-icon">🧪</span>
            <span className="btn-label">Show New Workers 2nd</span>
            <span className="btn-desc">New Workers</span>
          </button>
        </div>



        

        <div className="dashboard-expense-card">
          <h3>Total Business Expense</h3>

          <p className="expense-value">
            PKR {Number(totalExpense ?? 0).toFixed(2)}
          </p>
        </div>
      </div>
    </div>
  );
}

export default DashboardScreen;