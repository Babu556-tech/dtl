import React, { createContext, useContext, useState, useEffect } from 'react';
import { ClerkProvider, SignInButton, UserButton, useUser as useClerkUser, useClerk } from '@clerk/clerk-react';

const ClerkAvailabilityContext = createContext({ isClerkAvailable: false });

export class ClerkErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.warn('[Clerk] Initialization error handled gracefully:', error?.message || error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <ClerkAvailabilityContext.Provider value={{ isClerkAvailable: false }}>
          {this.props.fallback || this.props.children}
        </ClerkAvailabilityContext.Provider>
      );
    }
    return (
      <ClerkAvailabilityContext.Provider value={{ isClerkAvailable: true }}>
        {this.props.children}
      </ClerkAvailabilityContext.Provider>
    );
  }
}

export function SafeClerkProvider({ publishableKey, children }) {
  if (!publishableKey || publishableKey.trim() === '' || publishableKey.includes('placeholder')) {
    return (
      <ClerkAvailabilityContext.Provider value={{ isClerkAvailable: false }}>
        {children}
      </ClerkAvailabilityContext.Provider>
    );
  }

  return (
    <ClerkErrorBoundary fallback={children}>
      <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/">
        <ClerkAvailabilityContext.Provider value={{ isClerkAvailable: true }}>
          {children}
        </ClerkAvailabilityContext.Provider>
      </ClerkProvider>
    </ClerkErrorBoundary>
  );
}

export function useSafeClerk() {
  const { isClerkAvailable } = useContext(ClerkAvailabilityContext);
  try {
    if (isClerkAvailable) {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      const clerk = useClerk();
      return {
        clerk,
        isClerkAvailable: true,
        signInWithGoogle: async () => {
          if (!clerk) throw new Error('Authentication is initializing. Please try again.');
          if (clerk.authenticateWithPopup) {
            return clerk.authenticateWithPopup({ strategy: 'oauth_google' });
          }
          return clerk.openSignIn();
        },
        signOut: () => clerk?.signOut()
      };
    }
  } catch (err) {
    console.warn('[Clerk] Hook unavailable:', err);
  }
  return { clerk: null, isClerkAvailable: false, signInWithGoogle: null, signOut: null };
}

export function useSafeUser() {
  const { isClerkAvailable } = useContext(ClerkAvailabilityContext);
  try {
    if (isClerkAvailable) {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      const clerk = useClerkUser();
      return {
        user: clerk?.user || null,
        isSignedIn: !!clerk?.isSignedIn,
        isClerkAvailable: true
      };
    }
  } catch (err) {
    // Graceful fallback
  }
  return { user: null, isSignedIn: false, isClerkAvailable: false };
}

export function SafeSignInButton({ children, fallbackOnClick, ...props }) {
  const { isClerkAvailable } = useContext(ClerkAvailabilityContext);

  if (!isClerkAvailable) {
    return React.cloneElement(React.Children.only(children), {
      onClick: (e) => {
        if (fallbackOnClick) fallbackOnClick(e);
        else alert('Clerk authentication is ready. To enable live social SSO, provide a live Clerk Publishable Key in .env.');
      }
    });
  }

  try {
    return (
      <SignInButton {...props}>
        {children}
      </SignInButton>
    );
  } catch (e) {
    return React.cloneElement(React.Children.only(children), {
      onClick: fallbackOnClick
    });
  }
}

export function SafeUserButton(props) {
  const { isClerkAvailable } = useContext(ClerkAvailabilityContext);
  if (!isClerkAvailable) return null;

  try {
    return <UserButton {...props} />;
  } catch (e) {
    return null;
  }
}
