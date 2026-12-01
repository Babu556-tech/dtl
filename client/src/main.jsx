import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { SafeClerkProvider } from './components/ClerkWrapper.jsx';

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SafeClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
      <App />
    </SafeClerkProvider>
  </StrictMode>,
);

