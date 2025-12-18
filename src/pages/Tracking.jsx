// src/pages/Tracking.jsx
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Tracking = () => {
  const { deviceId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [device, setDevice] = useState(null);
  const [locationHistory, setLocationHistory] = useState([]);
  const [lastLocation, setLastLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [newLocation, setNewLocation] = useState({
    latitude: '',
    longitude: '',
    recordedAddress: '',
    recordedById: user?.userId || ''
  });

  const fetchDeviceDetails = async () => {
    try {
      const response = await fetch(`http://localhost:8080/api/devices/get/${deviceId}`, {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        setDevice(data);
      } else {
        setError('Device not found');
      }
    } catch (err) {
      setError('Failed to fetch device details');
      console.error('Error fetching device:', err);
    }
  };

  const fetchLastLocation = async () => {
    try {
      const response = await fetch(`http://localhost:8080/api/tracking/${deviceId}/last-location`, {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        setLastLocation(data);
      }
    } catch (err) {
      console.error('Error fetching last location:', err);
    }
  };

  const fetchLocationHistory = async () => {
    try {
      const response = await fetch(`http://localhost:8080/api/tracking/${deviceId}/history`, {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        setLocationHistory(data);
      }
    } catch (err) {
      console.error('Error fetching location history:', err);
    }
  };

  useEffect(() => {
    if (deviceId) {
      Promise.all([
        fetchDeviceDetails(),
        fetchLastLocation(),
        fetchLocationHistory()
      ]).finally(() => setLoading(false));
    }
  }, [deviceId]);

  const handleReportLocation = async () => {
    try {
      const response = await fetch(
        `http://localhost:8080/api/tracking/report?deviceId=${deviceId}&latitude=${newLocation.latitude}&longitude=${newLocation.longitude}&recordedAddress=${encodeURIComponent(newLocation.recordedAddress)}&recordedById=${user.userId}`,
        {
          method: 'POST',
          credentials: 'include',
        }
      );

      if (response.ok) {
        setShowReportModal(false);
        setNewLocation({ latitude: '', longitude: '', recordedAddress: '', recordedById: user.userId });
        fetchLastLocation();
        fetchLocationHistory();
        fetchDeviceDetails();
      } else {
        const error = await response.text();
        setError(error || 'Failed to report location');
      }
    } catch (err) {
      setError('Failed to report location');
    }
  };

  const handleGetCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setNewLocation({
            ...newLocation,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        (error) => {
          setError('Failed to get current location: ' + error.message);
        }
      );
    } else {
      setError('Geolocation is not supported by this browser');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading tracking data...</p>
        </div>
      </div>
    );
  }

  if (error && !device) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-950 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-white mb-4">Device Not Found</h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <button
            onClick={() => navigate('/devices')}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white rounded-xl font-medium transition-all"
          >
            Back to Devices
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-950 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <div className="flex items-center space-x-4 mb-2">
              <button
                onClick={() => navigate('/devices')}
                className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path>
                </svg>
              </button>
              <h1 className="text-3xl font-bold text-white">Device Tracking</h1>
            </div>
            <p className="text-gray-400">Tracking device: {device?.model} ({device?.imei})</p>
          </div>
          <button
            onClick={() => setShowReportModal(true)}
            className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-700 hover:to-emerald-600 text-white rounded-xl font-medium transition-all flex items-center space-x-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
            </svg>
            <span>Report Location</span>
          </button>
        </div>

        {error && (
          <div className="mb-6 bg-red-900/30 border border-red-700/50 rounded-2xl p-4">
            <div className="flex items-center space-x-3">
              <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
              <p className="text-red-300">{error}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Device Info Card */}
          <div className="bg-gray-800/50 backdrop-blur-xl rounded-2xl border border-gray-700/50 p-6">
            <h2 className="text-xl font-semibold text-white mb-6">Device Information</h2>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Model</span>
                <span className="text-white font-medium">{device?.model}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-400">IMEI</span>
                <span className="text-white font-mono">{device?.imei}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Serial Number</span>
                <span className="text-white">{device?.serialNumber || 'N/A'}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Registration Date</span>
                <span className="text-white">
                  {device?.registrationDate ? new Date(device.registrationDate).toLocaleDateString() : 'N/A'}
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Last Reported</span>
                <span className="text-white">
                  {device?.lastReportedAt ? new Date(device.lastReportedAt).toLocaleString() : 'Never'}
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Status</span>
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                  device?.lastReportedAt && new Date(device.lastReportedAt) > new Date(Date.now() - 5 * 60 * 1000)
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-yellow-500/20 text-yellow-400'
                }`}>
                  <span className={`w-2 h-2 rounded-full mr-2 ${
                    device?.lastReportedAt && new Date(device.lastReportedAt) > new Date(Date.now() - 5 * 60 * 1000)
                      ? 'bg-green-400'
                      : 'bg-yellow-400'
                  }`}></span>
                  {device?.lastReportedAt && new Date(device.lastReportedAt) > new Date(Date.now() - 5 * 60 * 1000)
                    ? 'Online'
                    : 'Offline'}
                </span>
              </div>
            </div>
          </div>

          {/* Last Location Card */}
          <div className="bg-gradient-to-br from-blue-900/30 to-cyan-900/30 rounded-2xl border border-blue-700/30 p-6">
            <h2 className="text-xl font-semibold text-white mb-6">Last Known Location</h2>
            
            {lastLocation ? (
              <div className="space-y-4">
                <div className="flex items-center space-x-4">
                  <div className="w-16 h-16 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-xl flex items-center justify-center">
                    <svg className="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-white">
                      {lastLocation.latitude.toFixed(6)}, {lastLocation.longitude.toFixed(6)}
                    </h3>
                    <p className="text-blue-300">{lastLocation.recordedAddress}</p>
                  </div>
                </div>
                
                <div className="space-y-3 pt-4 border-t border-blue-700/30">
                  <div className="flex items-center justify-between">
                    <span className="text-blue-300">Reported At</span>
                    <span className="text-white">
                      {new Date(lastLocation.timestamp).toLocaleString()}
                    </span>
                  </div>
                  
                  {lastLocation.recordedBy && (
                    <div className="flex items-center justify-between">
                      <span className="text-blue-300">Reported By</span>
                      <span className="text-white">{lastLocation.recordedBy?.fullName}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <svg className="w-16 h-16 text-blue-400/30 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"></path>
                </svg>
                <h3 className="text-xl font-semibold text-white mb-2">No Location Data</h3>
                <p className="text-blue-300">This device hasn't reported any location yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* Location History */}
        <div className="mt-8 bg-gray-800/50 backdrop-blur-xl rounded-2xl border border-gray-700/50 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-white">Location History</h2>
            <button
              onClick={fetchLocationHistory}
              className="px-4 py-2 bg-gray-700/50 hover:bg-gray-700 text-gray-300 rounded-lg transition-colors flex items-center space-x-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
              </svg>
              <span>Refresh</span>
            </button>
          </div>
          
          {locationHistory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700/30">
                  <tr>
                    <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Timestamp</th>
                    <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Coordinates</th>
                    <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Address</th>
                    <th className="py-3 px-6 text-left text-sm font-semibold text-gray-300">Reported By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/50">
                  {locationHistory.map((location) => (
                    <tr key={location.locationHistoryId} className="hover:bg-gray-700/30 transition-colors">
                      <td className="py-4 px-6">
                        <span className="text-gray-300">
                          {new Date(location.timestamp).toLocaleString()}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-white font-mono">
                          {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-gray-300">{location.recordedAddress || 'Not specified'}</span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-gray-300">{location.recordedBy?.fullName || 'System'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12">
              <svg className="w-16 h-16 text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"></path>
              </svg>
              <h3 className="text-xl font-semibold text-gray-300 mb-2">No History Available</h3>
              <p className="text-gray-500">This device hasn't reported any locations yet.</p>
            </div>
          )}
        </div>

        {/* Report Location Modal */}
        {showReportModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
            <div className="bg-gray-800/90 backdrop-blur-xl rounded-2xl border border-gray-700/50 w-full max-w-md p-8">
              <h2 className="text-2xl font-bold text-white mb-6">Report New Location</h2>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      value={newLocation.latitude}
                      onChange={(e) => setNewLocation({...newLocation, latitude: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                      placeholder="e.g., -1.9441"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      value={newLocation.longitude}
                      onChange={(e) => setNewLocation({...newLocation, longitude: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                      placeholder="e.g., 30.0619"
                    />
                  </div>
                </div>
                
                <button
                  onClick={handleGetCurrentLocation}
                  className="w-full py-3 bg-gray-700/50 hover:bg-gray-700 text-gray-300 rounded-xl transition-colors flex items-center justify-center space-x-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                  </svg>
                  <span>Use Current Location</span>
                </button>
                
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Address (Optional)</label>
                  <textarea
                    value={newLocation.recordedAddress}
                    onChange={(e) => setNewLocation({...newLocation, recordedAddress: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-xl text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                    rows="3"
                    placeholder="Enter address or location description..."
                  />
                </div>
              </div>
              
              <div className="flex space-x-4 mt-8">
                <button
                  onClick={() => setShowReportModal(false)}
                  className="flex-1 py-3 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReportLocation}
                  disabled={!newLocation.latitude || !newLocation.longitude}
                  className={`flex-1 py-3 rounded-xl transition-colors ${
                    !newLocation.latitude || !newLocation.longitude
                      ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-700 hover:to-emerald-600 text-white'
                  }`}
                >
                  Report Location
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Tracking;