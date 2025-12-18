import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './contexts/ProtectedRoute';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Devices from './pages/Devices';
import Assignments from './pages/Assignments';
import Locations from './pages/Locations';
import Tracking from './pages/Tracking';
import Search from './pages/Search';
import LocationSelection from './pages/LocationSelection';
import VerifyOtp from './pages/VerifyOtp';
import DeviceTracking from './pages/Devicetracking';


function App() {
  return (
  
        <Routes>
          <Route path="/login" element={<Login />} />
             <Route path='/location-selection' element = {<LocationSelection/>}/>
             <Route path='/verify-otp' element={<VerifyOtp/>}/>
             <Route path="/tracking/:deviceId" element={<DeviceTracking />} />
          
          {/* All protected routes wrapped in a layout with Navbar */}
          <Route path="/*" element={
            <ProtectedRoute requireActive={true}>
              <MainLayout />
            </ProtectedRoute>
          } />
        </Routes>
    
  );
}

// MainLayout component that includes Navbar and content
function MainLayout() {
  return (
    <div className="min-h-screen bg-gray-950">
      {/* Fixed Navbar that stays in place */}
      <Navbar />
      
      {/* Main content with proper margin for fixed sidebar */}
      <main className="lg:ml-64">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/devices" element={<Devices />} />
          <Route path="/assignments" element={<Assignments />} />
          <Route path="/locations" element={<Locations />} />
          <Route path="/tracking/:deviceId" element={<Tracking />} />
          <Route path="/search" element={<Search />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;