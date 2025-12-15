
import React from 'react';

// DEPRECATED: This file is a duplicate.
// The active application logic is located in 'src/App.tsx'.
// Please do not use this file.

const DeprecatedApp: React.FC = () => {
  return (
    <div className="p-10 text-center text-red-500 font-mono">
      CRITICAL ERROR: Duplicate App Component Loaded. 
      Please ensure index.tsx imports from './App' (root) not './components/App'.
    </div>
  );
};

export default DeprecatedApp;
