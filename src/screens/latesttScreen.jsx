import React, { useEffect, useState } from 'react';
import '../styles/ViewAllScreen.css';
import { getWorkersWithWeeklyWorkType } from '../data/sqliteDb';

export default function LatesttScreen({ goBack }) {
  const [workers, setWorkers] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadWorkers = async () => {
      try {
        const result = await getWorkersWithWeeklyWorkType();
        if (isMounted) {
          setWorkers(result);
        }
      } catch (loadError) {
        console.error('Failed to load weekly workers:', loadError);
        if (isMounted) {
          setError('Unable to load weekly workers.');
        }
      }
    };

    loadWorkers();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="screen">
      <button className="btn-secondary" onClick={goBack}>← Back</button>

      <div className="viewall-header">
        <h2>Weekly Workers</h2>
        <p>Workers with a weekly schedule.</p>
      </div>

      {error ? (
        <p>{error}</p>
      ) : workers.length > 0 ? (
        <div className="persons-list">
          {workers.map((worker) => (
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
        <p>No weekly workers found.</p>
      )}
    </div>
  );
}