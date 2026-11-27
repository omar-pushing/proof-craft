import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { migrateLegacyHashRoute } from './app/legacyRoutes.js';
import './styles/index.css';

// Keep previously shared /#/ links useful while all new navigation uses clean paths.
migrateLegacyHashRoute(window);

createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>);
