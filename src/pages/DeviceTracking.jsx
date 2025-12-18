import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import DashboardHeader from '../components/DashboardHeader';
import Navbar from '../components/Navbar'; // Import Navbar
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const DeviceTracking = () => {
  const { deviceId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [device, setDevice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tracking, setTracking] = useState(false);
  const [locationHistory, setLocationHistory] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [deviceStatus, setDeviceStatus] = useState({ online: false });
  const [timeRange, setTimeRange] = useState(24); // hours
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showGeofence, setShowGeofence] = useState(false);
  const [geofenceRadius, setGeofenceRadius] = useState(1000); // meters
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 1024); // State for sidebar
  
  const watchId = useRef(null);
  const mapRef = useRef(null);
  const intervalRef = useRef(null);

  // Custom icons
  const deviceIcon = new L.Icon({
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });

  const currentIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });

  // Fetch device details
  const fetchDevice = async () => {
    try {
      const response = await fetch(`http://localhost:8080/api/devices/get/${deviceId}`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setDevice(data);
      }
    } catch (err) {
      console.error('Error fetching device:', err);
    }
  };

  // Fetch location history
  const fetchLocationHistory = async () => {
    try {
      const response = await fetch(
        `http://localhost:8080/api/tracking/device/${deviceId}/history?hours=${timeRange}`,
        { credentials: 'include' }
      );
      if (response.ok) {
        const data = await response.json();
        setLocationHistory(data);
      }
    } catch (err) {
      console.error('Error fetching location history:', err);
    }
  };

  // Fetch current location
  const fetchCurrentLocation = async () => {
    try {
      const response = await fetch(
        `http://localhost:8080/api/tracking/device/${deviceId}/current-location`,
        { credentials: 'include' }
      );
      if (response.ok) {
        const data = await response.json();
        setCurrentLocation(data);
      }
    } catch (err) {
      console.error('Error fetching current location:', err);
    }
  };

  // Fetch device status
  const fetchDeviceStatus = async () => {
    try {
      const response = await fetch(
        `http://localhost:8080/api/tracking/device/${deviceId}/status`,
        { credentials: 'include' }
      );
      if (response.ok) {
        const data = await response.json();
        setDeviceStatus(data);
      }
    } catch (err) {
      console.error('Error fetching device status:', err);
    }
  };

  // Get browser's current location
  const getBrowserLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date().toISOString()
        }),
        (error) => reject(error),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  };

  // Report location to backend (for testing)
  const reportLocation = async (latitude, longitude) => {
    try {
      const response = await fetch('http://localhost:8080/api/tracking/report-location', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          deviceId,
          latitude,
          longitude,
          address: 'Reported via browser'
        })
      });

      if (response.ok) {
        console.log('Location reported successfully');
        fetchCurrentLocation();
        fetchLocationHistory();
        fetchDeviceStatus();
      }
    } catch (err) {
      console.error('Error reporting location:', err);
    }
  };

  // Start tracking (real-time updates)
  const startTracking = async () => {
    if (tracking) return;

    setTracking(true);
    
    try {
      // Get initial location
      const location = await getBrowserLocation();
      await reportLocation(location.latitude, location.longitude);

      // Start watching position
      watchId.current = navigator.geolocation.watchPosition(
        async (position) => {
          await reportLocation(position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          console.error('Geolocation error:', error);
          setTracking(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0,
          distanceFilter: 10 // Update every 10 meters
        }
      );

      // Also set up periodic status checks
      intervalRef.current = setInterval(() => {
        fetchDeviceStatus();
      }, 30000); // Check every 30 seconds

    } catch (err) {
      console.error('Error starting tracking:', err);
      setTracking(false);
    }
  };

  // Stop tracking
  const stopTracking = () => {
    if (watchId.current) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setTracking(false);
  };

  // Manual location update
  const handleManualUpdate = async () => {
    setIsRefreshing(true);
    try {
      const location = await getBrowserLocation();
      await reportLocation(location.latitude, location.longitude);
    } catch (err) {
      setError('Unable to get location: ' + err.message);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Refresh all data
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        fetchDevice(),
        fetchCurrentLocation(),
        fetchLocationHistory(),
        fetchDeviceStatus()
      ]);
    } catch (err) {
      console.error('Error refreshing:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Initialize
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([
        fetchDevice(),
        fetchCurrentLocation(),
        fetchLocationHistory(),
        fetchDeviceStatus()
      ]);
      setLoading(false);
    };
    init();

    // Cleanup
    return () => {
      stopTracking();
    };
  }, [deviceId, timeRange]);

  // Handle window resize for sidebar
  useEffect(() => {
    const handleResize = () => {
      setSidebarOpen(window.innerWidth >= 1024);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-red-500 border-t-transparent mb-6"></div>
          <h2 className="text-2xl font-bold text-white mb-2">Loading Device Tracking</h2>
          <p className="text-gray-300">Initializing location data...</p>
        </div>
      </div>
    );
  }

  // Prepare map data
  const mapCenter = currentLocation 
    ? [currentLocation.latitude, currentLocation.longitude]
    : [0, 0];

  const pathLine = locationHistory
    .filter(loc => loc.latitude && loc.longitude)
    .map(loc => [loc.latitude, loc.longitude]);

  return (
    <div className="min-h-screen bg-gray-950 flex">
      {/* Include Navbar */}
      <Navbar />
      
      <div className="flex-1 flex flex-col lg:ml-64">
        <DashboardHeader
          title={device ? `Tracking: ${device.deviceName || device.model}` : 'Device Tracking'}
          subtitle="Real-time location tracking and monitoring"
          onRefresh={handleRefresh}
          isRefreshing={isRefreshing}
          showBackButton={true}
          onBack={() => navigate('/devices')}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
        />

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 mt-16 lg:mt-0">
          <div className="max-w-7xl mx-auto">
            {/* Device Info Card */}
            <div className="bg-gradient-to-r from-red-900/20 to-pink-900/20 backdrop-blur-sm rounded-xl border border-red-900/30 p-6 mb-6">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex items-center space-x-4">
                  <div className="w-16 h-16 bg-gradient-to-r from-red-600 to-pink-500 rounded-xl flex items-center justify-center">
                    <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" 
                        d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white">{device?.deviceName || device?.model}</h3>
                    <div className="flex items-center space-x-4 mt-2">
                      <div className="flex items-center space-x-2">
                        <div className={`w-3 h-3 rounded-full ${deviceStatus.online ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                        <span className={`text-sm font-medium ${deviceStatus.online ? 'text-green-400' : 'text-red-400'}`}>
                          {deviceStatus.online ? 'Online' : 'Offline'}
                        </span>
                      </div>
                      <span className="text-gray-400 text-sm">IMEI: {device?.imei}</span>
                      <span className="text-gray-400 text-sm">Type: {device?.deviceType || 'Mobile'}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={handleManualUpdate}
                    disabled={isRefreshing}
                    className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white rounded-lg transition-all flex items-center space-x-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>Update Location</span>
                  </button>
                  
                  <button
                    onClick={tracking ? stopTracking : startTracking}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-2 ${
                      tracking 
                        ? 'bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600' 
                        : 'bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-700 hover:to-emerald-600'
                    } text-white`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {tracking ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      )}
                    </svg>
                    <span>{tracking ? 'Stop Tracking' : 'Start Real-time'}</span>
                  </button>
                  
                  <button
                    onClick={() => setShowGeofence(!showGeofence)}
                    className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-2 ${
                      showGeofence
                        ? 'bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-700 hover:to-violet-600' 
                        : 'bg-gray-800 hover:bg-gray-700'
                    } text-white`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Geofence</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-gradient-to-r from-red-900/20 to-pink-900/20 backdrop-blur-sm rounded-xl border border-red-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Last Updated</p>
                    <p className="text-lg font-bold text-white">
                      {currentLocation 
                        ? new Date(currentLocation.timestamp).toLocaleTimeString()
                        : 'Never'
                      }
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-red-600/20 to-pink-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-blue-900/20 to-cyan-900/20 backdrop-blur-sm rounded-xl border border-blue-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Total Locations</p>
                    <p className="text-lg font-bold text-white">{locationHistory.length}</p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-green-900/20 to-emerald-900/20 backdrop-blur-sm rounded-xl border border-green-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Current Accuracy</p>
                    <p className="text-lg font-bold text-white">
                      {currentLocation?.accuracy ? `${Math.round(currentLocation.accuracy)}m` : 'N/A'}
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-green-600/20 to-emerald-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-purple-900/20 to-violet-900/20 backdrop-blur-sm rounded-xl border border-purple-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Time Range</p>
                    <select
                      value={timeRange}
                      onChange={(e) => setTimeRange(parseInt(e.target.value))}
                      className="bg-transparent text-lg font-bold text-white focus:outline-none"
                    >
                      <option value={1}>Last 1 hour</option>
                      <option value={6}>Last 6 hours</option>
                      <option value={24}>Last 24 hours</option>
                      <option value={168}>Last week</option>
                      <option value={720}>Last month</option>
                    </select>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-purple-600/20 to-violet-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Map Section */}
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl border border-red-900/30 overflow-hidden mb-6">
              <div className="p-4 border-b border-red-900/30 bg-gradient-to-r from-red-900/10 to-pink-900/10">
                <h3 className="text-lg font-semibold text-white">Live Location Map</h3>
                <p className="text-gray-400 text-sm">Real-time tracking and movement history</p>
              </div>
              
              <div className="h-[500px] relative">
                {currentLocation ? (
                  <MapContainer
                    center={mapCenter}
                    zoom={15}
                    style={{ height: '100%', width: '100%' }}
                    ref={mapRef}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    
                    {/* Current location marker */}
                    <Marker position={mapCenter} icon={currentIcon}>
                      <Popup>
                        <div className="text-gray-800">
                          <strong>Current Location</strong><br />
                          <strong>Time:</strong> {new Date(currentLocation.timestamp).toLocaleString()}<br />
                          <strong>Lat:</strong> {currentLocation.latitude.toFixed(6)}<br />
                          <strong>Lng:</strong> {currentLocation.longitude.toFixed(6)}<br />
                          <strong>Address:</strong> {currentLocation.recordedAddress || 'Not recorded'}
                        </div>
                      </Popup>
                    </Marker>
                    
                    {/* Path history */}
                    {pathLine.length > 1 && (
                      <Polyline
                        pathOptions={{ color: '#ef4444', weight: 3, opacity: 0.7 }}
                        positions={pathLine}
                      />
                    )}
                    
                    {/* Historical markers */}
                    {locationHistory.slice(0, 20).map((loc, index) => (
                      <Marker
                        key={loc.locationHistoryId}
                        position={[loc.latitude, loc.longitude]}
                        icon={deviceIcon}
                        opacity={0.5}
                      >
                        <Popup>
                          <div className="text-gray-800">
                            <strong>Historical Location</strong><br />
                            <strong>Time:</strong> {new Date(loc.timestamp).toLocaleString()}<br />
                            <strong>Lat:</strong> {loc.latitude.toFixed(6)}<br />
                            <strong>Lng:</strong> {loc.longitude.toFixed(6)}
                          </div>
                        </Popup>
                      </Marker>
                    ))}
                    
                    {/* Geofence circle */}
                    {showGeofence && currentLocation && (
                      <Circle
                        center={mapCenter}
                        radius={geofenceRadius}
                        pathOptions={{ color: 'blue', fillColor: 'blue', fillOpacity: 0.1 }}
                      />
                    )}
                  </MapContainer>
                ) : (
                  <div className="h-full flex items-center justify-center bg-gray-800/30">
                    <div className="text-center">
                      <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <h3 className="text-xl font-bold text-white mb-2">No Location Data</h3>
                      <p className="text-gray-400">Start tracking to see the device location on the map</p>
                      <button
                        onClick={startTracking}
                        className="mt-4 px-4 py-2 bg-gradient-to-r from-red-600 to-pink-500 text-white rounded-lg hover:opacity-90"
                      >
                        Start Tracking
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Location History Table */}
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl border border-red-900/30 overflow-hidden">
              <div className="p-4 border-b border-red-900/30 bg-gradient-to-r from-red-900/10 to-pink-900/10">
                <h3 className="text-lg font-semibold text-white">Location History</h3>
                <p className="text-gray-400 text-sm">Showing last {timeRange} hours of location data</p>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gradient-to-r from-red-900/20 to-pink-900/20">
                    <tr>
                      <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Timestamp</th>
                      <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Coordinates</th>
                      <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Address</th>
                      <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-red-900/20">
                    {locationHistory.map((location) => (
                      <tr key={location.locationHistoryId} className="hover:bg-red-900/5 transition-colors">
                        <td className="py-3 px-6">
                          <div className="text-sm">
                            <div className="text-gray-300 font-medium">
                              {new Date(location.timestamp).toLocaleDateString()}
                            </div>
                            <div className="text-gray-500 text-xs">
                              {new Date(location.timestamp).toLocaleTimeString()}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-6">
                          <div className="font-mono text-sm text-gray-300">
                            {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                          </div>
                        </td>
                        <td className="py-3 px-6">
                          <span className="text-gray-300">{location.recordedAddress || 'Not recorded'}</span>
                        </td>
                        <td className="py-3 px-6">
                          <button
                            onClick={() => {
                              if (mapRef.current && location.latitude && location.longitude) {
                                mapRef.current.flyTo([location.latitude, location.longitude], 15);
                              }
                            }}
                            className="px-3 py-1 text-xs bg-gradient-to-r from-blue-900/20 to-cyan-900/20 hover:from-blue-900/30 hover:to-cyan-900/30 text-blue-300 rounded-lg transition-all border border-blue-900/30"
                          >
                            View on Map
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                
                {locationHistory.length === 0 && (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-800/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">No Location History</h3>
                    <p className="text-gray-400">Start tracking to record location history</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default DeviceTracking;