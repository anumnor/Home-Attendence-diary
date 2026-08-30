import React from 'react';
import { handleTotalPaymentPerWorker } from '../data/sqliteDb';

export default function LatestScreen({ goBack }) {
  return (
    <div className="screen">
      <button className="btn-secondary" onClick={goBack}>← Back</button>
      <div className="viewall-header">
        <h2>Latest Screen2nd
          
    
        </h2>
        <p>This is a placeholder for the latest screen.</p>
        
      </div>
    </div>
  );
}
