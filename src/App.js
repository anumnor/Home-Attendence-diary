import React, { useEffect, useState } from 'react';
import DashboardScreen from './screens/DashboardScreen';
import AddPersonScreen from './screens/AddPersonScreen';
import LatestScreen from './screens/latestScreen';
import LatesttScreen from './screens/latesttScreen';

import ViewAllScreen from './screens/ViewAllScreen';
import AttendanceScreen from './screens/AttendanceScreen';
import WorkerDetailScreen from './screens/WorkerDetailScreen';
import PracticeScreen from './screens/PracticeScreen';
import LoanScreen from './screens/LoanScreen';
import './App.css';
import { attachSQLiteDebugCommands, loadPersonsFromDb, saveWorkerToDb, getTotalBusinessExpense } from './data/sqliteDb';

export default function App() {
  const [screen, setScreen] = useState('dashboard');
  const [persons, setPersons] = useState([]);
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [editingPerson, setEditingPerson] = useState(null);
  const [totalBusinessExpense, setTotalBusinessExpense] = useState(0);

  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      try {
        await attachSQLiteDebugCommands();
        const [savedPersons, expense] = await Promise.all([
          loadPersonsFromDb(),
          getTotalBusinessExpense()
        ]);
        if (isMounted) {
          setPersons(savedPersons);
          setTotalBusinessExpense(Number(expense.total_expense || 0));
        }
      } catch (error) {
        console.error('Failed to load data from SQLite:', error);
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  const goToDashboard = () => {
    setScreen('dashboard');
  };

  const goToAddPerson = (person = null) => {
    setEditingPerson(person);
    setScreen('addPerson');
  };

  const handleSavePerson = async (formData) => {
    try {
      await saveWorkerToDb(formData);
      const savedPersons = await loadPersonsFromDb();
      setPersons(savedPersons);
      setEditingPerson(null);
      alert(formData.id ? 'Person updated successfully!' : 'Person added successfully!');
      goToDashboard();
    } catch (error) {
      console.error('Failed to save person:', error);
      alert('Failed to save person in database');
    }
  };

  const goToAttendance = () => {
    setScreen('attendance');
  };

  const goToViewAll = () => {
    setEditingPerson(null);
    setScreen('viewAll');
  };

  const goToWorkerDetail = (person) => {
    setSelectedPerson(person);
    setScreen('workerDetail');
  };

  const goToLoan = (person = null) => {
    setSelectedPerson(person);
    setScreen('loan');
  };

  const goBackToViewAll = () => {
    setSelectedPerson(null);
    setScreen('viewAll');
  };

  const goToSalaryReport = () => {
    alert('Salary Report functionality - to be implemented');
  };

  const goToPractice = () => {
    setScreen('practice');
  };

  const goTolatest = () => {
    setScreen('latest');
  };

  const goTolatest1 = () => {
    setScreen('latestt');
  };

  return (
    <div className="app-container">
      {screen === 'dashboard' && (
        <DashboardScreen 
          goToAddPerson={goToAddPerson}
          goToAttendance={goToAttendance}
          goToViewAll={goToViewAll}
          goToSalaryReport={goToSalaryReport}
          goToPractice={goToPractice}
          goTolatest={goTolatest}
          goTolatest1={goTolatest1}
          totalExpense={totalBusinessExpense}
        />
      )}








        {screen === 'latestt' && (
        <LatesttScreen 
          goBack={goToDashboard}
          onSave={handleSavePerson}
          initialPerson={editingPerson}
        />
      )}

        {screen === 'latest' && (
          <LatestScreen goBack={goToDashboard} />
        )}


      {screen === 'addPerson' && (
        <AddPersonScreen 
          goBack={goToDashboard}
          onSave={handleSavePerson}
          initialPerson={editingPerson}
        />
      )}

      {screen === 'viewAll' && (
        <ViewAllScreen 
          persons={persons}
          goBack={goToDashboard}
          goToAddPerson={goToAddPerson}
          goToWorkerDetail={goToWorkerDetail}
          goToLoan={goToLoan}
          onEditPerson={goToAddPerson}
        />
      )}

      {screen === 'attendance' && (
        <AttendanceScreen 
          persons={persons}
          goBack={goToDashboard}
        />
      )}

      {screen === 'practice' && (
        <PracticeScreen
          persons={persons}
          goBack={goToDashboard}
        />
      )}

      {screen === 'workerDetail' && selectedPerson && (
        <WorkerDetailScreen
          person={selectedPerson}
          goBack={goBackToViewAll}
        />
      )}

      {screen === 'loan' && (
        <LoanScreen
          persons={persons}
          initialPerson={selectedPerson}
          goBack={goToViewAll}
        />
      )}

    </div>
  );
}