/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { checkAndSeedDatabase } from './firebase';
import CustomerPage from './components/CustomerPage';
import KarigarPage from './components/KarigarPage';
import AdminPage from './components/AdminPage';
import HistoryPage from './components/HistoryPage';

export default function App() {
  // Hash routing status
  const [currentHash, setCurrentHash] = useState(window.location.hash || '#/customer');

  // Load database bootstrap seeds on load and set up window hash listener
  useEffect(() => {
    // Check and populate empty RTD with elegant presets
    checkAndSeedDatabase();

    const handleHashChange = () => {
      setCurrentHash(window.location.hash || '#/customer');
    };

    window.addEventListener('hashchange', handleHashChange);
    
    // Default redirect to customer page if path hash is blank
    if (!window.location.hash || window.location.hash === '#/') {
      window.location.hash = '#/customer';
    }

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // Simple route matcher based on hashes
  const renderActivePage = () => {
    switch (currentHash) {
      case '#/customer':
        return <CustomerPage />;
      case '#/karigar':
        return <KarigarPage />;
      case '#/admin':
        return <AdminPage />;
      case '#/history':
        return <HistoryPage />;
      default:
        return <CustomerPage />;
    }
  };

  return (
    <div className="min-h-screen bg-black">
      {renderActivePage()}
    </div>
  );
}

