import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initTheme } from './controller/useTheme';
import './styles.css';

initTheme();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <footer className="legal">SAP 공식 자료: © 2026 SAP SE or an SAP affiliate company. All rights reserved. SAP와 관계없는 학생 프로젝트.</footer>
  </StrictMode>,
);
