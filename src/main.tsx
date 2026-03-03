import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './i18n';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlowStoreProvider, appStore } from './store';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary variant="app">
      <FlowStoreProvider store={appStore}>
        <App />
      </FlowStoreProvider>
    </ErrorBoundary>
  </StrictMode>,
);
