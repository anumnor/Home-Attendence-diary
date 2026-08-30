import React, { useMemo, useState } from 'react';
import '../styles/ViewAllScreen.css';

export default function ViewAllScreen({ persons, goBack, goToAddPerson, goToWorkerDetail, onEditPerson, goToLoan }) {
  const [ageLimit, setAgeLimit] = useState('');
  const [searchText, setSearchText] = useState('');
  const [showFiltered, setShowFiltered] = useState(false);
  


  const formatWorkType = (worktype) => {
    if (!worktype) return 'Not specified';
    if (worktype === 'monthlyDays') return 'Multiple Days in a Week/Month';
    return worktype.charAt(0).toUpperCase() + worktype.slice(1);
  };

  const filteredPersons = useMemo(() => {  
    let filtered = persons;
    const searchQuery = String(searchText || '').trim().toLowerCase();

    if (searchQuery) {
      filtered = filtered.filter((person) => {
        const name = String(person.name || '').toLowerCase();
        const service = String(person.service || '').toLowerCase();
        return name.includes(searchQuery) || service.includes(searchQuery);
      });
    }


    if (showFiltered && ageLimit !== '') {
      const limit = Number(ageLimit);
      if (!Number.isNaN(limit)) {
        filtered = filtered.filter((person) => Number(person.age) < limit);
      }
    }

    return filtered;
  }, [persons, ageLimit, searchText, showFiltered]);

  const handleShowBelow = () => setShowFiltered(true);
  const handleClearFilter = () => {
    setAgeLimit('');
    setShowFiltered(false);
  };

  return (
    <div className="screen">
      <div className="viewall-top-actions">
        <button className="btn-secondary" onClick={goBack}>← Back</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-add-person" onClick={goToLoan}>+ Add Loan</button>
          <button className="btn-add-person" onClick={goToAddPerson}>+ Add New Person</button>
        </div>
      </div>
      
      <div className="viewall-header">
        <h2>All Persons</h2>
        <p className="person-count">Total: {persons.length} persons added</p>
      </div>

      <div className="viewall-filter-row">
        <label htmlFor="searchText">Search by name or service:</label>
        <input
          id="searchText"
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Enter name or service"
        />
        <label htmlFor="ageLimit">Show age less than:</label>
        <input
          id="ageLimit"
          type="number"
          min="0"
          value={ageLimit}
          onChange={(e) => setAgeLimit(e.target.value)}
          placeholder="Enter age"
        />
        <button className="btn-secondary" onClick={handleShowBelow}>Show Below</button>
        <button className="btn-secondary" onClick={handleClearFilter}>Clear</button>
      </div>

      {persons.length === 0 ? (
        <div className="empty-state">
          <p>No persons added yet.</p>
          <button className="btn-add-person empty-add-btn" onClick={goToAddPerson}>Add New Person</button>
        </div>
      ) : filteredPersons.length === 0 ? (
        <div className="empty-state">
          <p>No persons match the selected age filter.</p>
        </div>
      ) : (
        <div className="persons-list">
          {filteredPersons.map((person) => (
            <div key={person.id} className="person-card">
              <div className="person-header detail-title">
                <h3>Name: {person.name}</h3>
                <span className="frequency-badge">{formatWorkType(person.worktype)}</span>
              </div>

              <div className="person-details">
                <p><strong>Phone:</strong> {person.contact || 'N/A'}</p>
                <p><strong>Gender:</strong> {person.gender || 'N/A'}</p>
                <p><strong>Age:</strong> {person.age || 'N/A'}</p>
                <p><strong>Service:</strong> {person.service || 'N/A'}</p>
                <p><strong>Work Type:</strong> {formatWorkType(person.worktype)}</p>
                {person.pricePerQuantity && <p><strong>Price/Quantity/Kg:</strong> PKR {person.pricePerQuantity}</p>}
                {person.pricePerHour && <p><strong>Price/Hour:</strong> PKR {person.pricePerHour}</p>}

                <div className="timing-section">
                  <strong>Selected Schedule:</strong>
                  {person.worktype === 'daily' && (
                    <p>{person.starttime} - {person.endtime}</p>
                  )}

                  {person.worktype === 'weekly' && person.daysWithTime && (
                    <div className="schedule-list">
                      {Object.entries(person.daysWithTime).map(([day, time]) => (
                        <p key={day}>{day}: {time.starttime} - {time.endtime}</p>
                      ))}
                    </div>
                  )}

                  {person.worktype === 'monthly' && person.datesWithTime && (
                    <div className="schedule-list">
                      {Object.entries(person.datesWithTime).map(([date, time]) => (
                        <p key={date}>Date {date}: {time.starttime} - {time.endtime}</p>
                      ))}
                    </div>
                  )}

                  {person.worktype === 'monthlyDays' && (
                    <>
                      {person.daysWithTime && Object.keys(person.daysWithTime).length > 0 && (
                        <div className="schedule-list">
                          <strong className="subschedule-label">Days:</strong>
                          {Object.entries(person.daysWithTime).map(([day, time]) => (
                            <p key={day}>{day}: {time.starttime} - {time.endtime}</p>
                          ))}
                        </div>
                      )}
                      {person.datesWithTime && Object.keys(person.datesWithTime).length > 0 && (
                        <div className="schedule-list">
                          <strong className="subschedule-label">Dates:</strong>
                          {Object.entries(person.datesWithTime).map(([date, time]) => (
                            <p key={date}>Date {date}: {time.starttime} - {time.endtime}</p>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="person-card-actions">
                  <button className="btn-secondary" onClick={() => onEditPerson(person)}>Edit</button>
                  <button className="btn-add-person" onClick={() => goToWorkerDetail(person)}>
                    View Details
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
