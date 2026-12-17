import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@shivashirsath/morphkit/css';
import '../lib/styles/assistant.css';
import './demo.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
