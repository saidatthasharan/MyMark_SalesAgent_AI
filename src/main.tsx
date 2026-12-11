import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { CiProvider } from './context/CiContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CiProvider>
      <App />
    </CiProvider>
  </StrictMode>
);
