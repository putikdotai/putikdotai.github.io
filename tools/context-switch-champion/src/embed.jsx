// putik.ai entry: games.js loads game.css into a shadow root and calls ContextSwitch.mount(container).
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './ui/App.jsx';
import { env } from './env.js';
import './ui/styles.css';
window.ContextSwitch = {
  mount(el) {
    env.root = el; env.embedded = true;
    createRoot(el).render(<App />);
  },
};
