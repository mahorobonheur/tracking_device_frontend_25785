import { createContext, useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  
  // Refs to prevent infinite loops
  const fetchInProgress = useRef(false);
  const initialFetchDone = useRef(false);
  const lastFetchTime = useRef(0);

  const loginWithGoogle = () => {
    // Clear any existing user data
    setUser(null);
    localStorage.removeItem('user');
    sessionStorage.removeItem('user');
    
    // Clear the refs
    initialFetchDone.current = false;
    lastFetchTime.current = 0;
    
    // Redirect to Google OAuth
    window.location.href = "http://localhost:8080/oauth2/authorization/google";
  };

  const fetchUser = useCallback(async (force = false) => {
    // Prevent multiple simultaneous fetches
    if (fetchInProgress.current) {
      console.log('Fetch already in progress, skipping...');
      return;
    }

    // Prevent excessive fetching (throttle to at least 2 seconds between fetches)
    const now = Date.now();
    if (!force && now - lastFetchTime.current < 2000) {
      console.log('Throttling fetch request...');
      return;
    }

    fetchInProgress.current = true;
    setLoading(true);
    setError(null);

    try {
      console.log('Fetching user from /api/current-user...');
      lastFetchTime.current = now;
      
      const response = await fetch("http://localhost:8080/api/current-user", {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        // Add cache control to prevent caching issues
        cache: 'no-store',
      });
      
      console.log('Response status:', response.status);
      
      if (response.status === 401) {
        console.log('User not authenticated (401)');
        setUser(null);
        localStorage.removeItem('user');
        initialFetchDone.current = true;
        return;
      }
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const userData = await response.json();
      console.log('User data received:', userData);
      
      if (userData.authenticated) {
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        initialFetchDone.current = true;
        
        // Check if we have OAuth code in URL (just returned from OAuth)
        const urlParams = new URLSearchParams(window.location.search);
        const hasOAuthCode = urlParams.has('code');
        
        if (hasOAuthCode) {
          // Remove OAuth parameters from URL without reloading
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
          
          // Redirect based on user status
          setTimeout(() => {
            if (!userData.active) {
              if (!userData.locationAssigned) {
                navigate('/location-selection', { replace: true });
              } else {
                navigate('/verify-otp', { replace: true });
              }
            } else {
              // User is active, ensure we're on home page
              if (location.pathname !== '/') {
                navigate('/', { replace: true });
              }
            }
          }, 100);
        }
      } else {
        // User not authenticated
        setUser(null);
        localStorage.removeItem('user');
        initialFetchDone.current = true;
      }
    } catch (err) {
      console.error("Error fetching user:", err);
      setError(err.message);
      setUser(null);
      localStorage.removeItem('user');
      initialFetchDone.current = true;
    } finally {
      setLoading(false);
      // Small delay before allowing next fetch
      setTimeout(() => {
        fetchInProgress.current = false;
      }, 500);
    }
  }, [navigate, location.pathname]);

  // Initial fetch on mount - only once
  useEffect(() => {
    // Check if we have user data in localStorage (for quick initial load)
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        setLoading(false);
      } catch (e) {
        console.error('Failed to parse stored user:', e);
        localStorage.removeItem('user');
      }
    }

    // Fetch fresh user data from server (with delay to prevent race conditions)
    const timer = setTimeout(() => {
      if (!initialFetchDone.current) {
        fetchUser();
      }
    }, 300);
    
    return () => clearTimeout(timer);
  }, []); // Empty dependency array - runs only once on mount

  // Handle OAuth redirects - only fetch when we have a code in URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const hasOAuthCode = urlParams.has('code');
    
    if (hasOAuthCode && !fetchInProgress.current) {
      console.log('OAuth code detected, fetching user...');
      // Small delay to ensure OAuth processing is complete
      const timer = setTimeout(() => {
        fetchUser();
      }, 500);
      
      return () => clearTimeout(timer);
    }
  }, [location.search, fetchUser]);

  // Auto-refetch user when navigating to certain pages (optional)
  useEffect(() => {
    // Only auto-refresh on specific pages that need fresh data
    const pagesThatNeedRefresh = ['/location-selection', '/verify-otp', '/dashboard'];
    const shouldRefresh = pagesThatNeedRefresh.includes(location.pathname);
    
    if (shouldRefresh && !fetchInProgress.current && initialFetchDone.current) {
      // Debounce the refresh to avoid multiple calls
      const timer = setTimeout(() => {
        fetchUser(true);
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [location.pathname, fetchUser]);

  const loginSuccess = (userData) => {
    if (userData) {
      setUser(userData);
      localStorage.setItem('user', JSON.stringify(userData));
    } else {
      fetchUser(true);
    }
  };

  const logout = async () => {
    try {
      console.log('Logging out...');
      
      // Clear local state first
      setUser(null);
      setError(null);
      initialFetchDone.current = false;
      lastFetchTime.current = 0;
      localStorage.removeItem('user');
      
      // Call server logout endpoint
      await fetch('http://localhost:8080/api/logout', {
        method: 'POST',
        credentials: 'include',
      });
      
      // Clear all cookies (optional, server should handle this)
      document.cookie.split(";").forEach((c) => {
        document.cookie = c
          .replace(/^ +/, "")
          .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
      });
      
      // Clear session storage
      sessionStorage.clear();
      
      // Redirect to login
      navigate('/login', { replace: true });
      
    } catch (error) {
      console.error('Error logging out:', error);
      setError('Logout failed. Please try again.');
      
      // Still clear local state and redirect even if server call fails
      setUser(null);
      localStorage.removeItem('user');
      navigate('/login', { replace: true });
    }
  };

  // Check authentication status (for route guards)
  const isAuthenticated = () => {
    return user !== null && user.authenticated === true;
  };

  // Check if user has a specific role
  const hasRole = (role) => {
    return user?.role === role;
  };

  const value = {
    user,
    loading,
    error,
    isAuthenticated: isAuthenticated(),
    hasRole,
    loginSuccess,
    logout,
    loginWithGoogle,
    fetchUser,
    refreshUser: () => fetchUser(true), // Force refresh
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};