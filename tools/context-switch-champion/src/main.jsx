import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App.jsx';
import { env } from './env.js';
import './ui/styles.css';
createRoot(document.getElementById('app')).render(<App />);
