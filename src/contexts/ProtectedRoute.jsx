import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const ProtectedRoute = ({ children, requireActive = false }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Check if user is authenticated
  if (!user || !user.authenticated) {
    console.log('User not authenticated, redirecting to login');
    return <Navigate to="/login" replace />;
  }

  // If this route requires active account (like home page)
  if (requireActive) {
    if (!user.active) {
      // User is not active, redirect to appropriate step
      if (!user.locationAssigned) {
        console.log('User needs location assignment, redirecting to location-selection');
        return <Navigate to="/location-selection" replace />;
      } else {
        console.log('User needs OTP verification, redirecting to verify-otp');
        return <Navigate to="/verify-otp" replace />;
      }
    }
    // User is active, allow access
    return children;
  }

  // For activation flow routes, check user status
  const currentPath = window.location.pathname;
  
  // If user is already active, redirect to home
  if (user.active) {
    console.log('User already active, redirecting to home');
    return <Navigate to="/" replace />;
  }

  // If user needs location selection but trying to access verify-otp
  if (!user.locationAssigned && currentPath === '/verify-otp') {
    console.log('User needs location first, redirecting to location-selection');
    return <Navigate to="/location-selection" replace />;
  }

  // If user has location assigned but trying to access location-selection
  if (user.locationAssigned && currentPath === '/location-selection') {
    console.log('User already has location, redirecting to verify-otp');
    return <Navigate to="/verify-otp" replace />;
  }

  // Allow access to the requested route
  return children;
};

export default ProtectedRoute;