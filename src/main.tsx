import './browserValidation';
import { report } from './operations';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tokens.css';
import './styles/base.css';
import './components/ui.css';
import './components/shell.css';
import './styles/workflow.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found.');

createRoot(container, {
  onUncaughtError() {
    report('application', 'permanent');
    container.textContent = 'Bridge could not continue. Reload the page to try again.';
  },
  onRecoverableError() {
    report('application', 'temporary');
  },
}).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
