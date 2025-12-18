import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import DashboardHeader from '../components/DashboardHeader';

const Devices = () => {
  const { user, fetchUser } = useAuth();
  const navigate = useNavigate();
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const [newDevice, setNewDevice] = useState({
    imei: '',
    serialNumber: '',
    model: '',
    deviceName: '',
    deviceType: 'MOBILE',
    primaryUser: null
  });

  // Simple debounce function
  const debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  };

  const fetchDevices = useCallback(async (pageNum = 0, search = '') => {
    setLoading(true);
    try {
      let url;
      
      if (search.trim()) {
        // Search devices with query parameter - searches ALL fields
        url = `http://localhost:8080/api/devices/search?q=${encodeURIComponent(search)}&page=${pageNum}&size=10`;
      } else {
        // Get all devices
        url = `http://localhost:8080/api/devices?page=${pageNum}&size=10`;
      }
      
      const response = await fetch(url, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server error:', errorText);
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setDevices(Array.isArray(data.data) ? data.data : []);
        setTotalPages(data.totalPages || 0);
        setTotalElements(data.totalElements || 0);
        setError('');
      } else {
        throw new Error(data.error || 'Failed to fetch devices');
      }
      
    } catch (err) {
      console.error('Error fetching devices:', err);
      setError(`Failed to fetch devices: ${err.message}`);
      setDevices([]);
      setTotalPages(0);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search function
  const debouncedSearchRef = useRef(
    debounce((searchValue, pageNum) => {
      fetchDevices(pageNum, searchValue);
    }, 500)
  );

  // Handle search input changes
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    setPage(0); // Reset to first page when searching
    debouncedSearchRef.current(value, 0);
  };

  // Initial fetch
  useEffect(() => {
    fetchDevices(page, searchTerm);
  }, [page]);

  const handleCreateDevice = async () => {
    try {
      // Basic validation
      if (!newDevice.imei.trim()) {
        setError('IMEI is required');
        return;
      }
      if (!newDevice.model.trim()) {
        setError('Model is required');
        return;
      }

      const response = await fetch('http://localhost:8080/api/devices/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(newDevice)
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        setShowAddModal(false);
        setNewDevice({ 
          imei: '', 
          serialNumber: '', 
          model: '', 
          deviceName: '',
          deviceType: 'MOBILE',
          primaryUser: null 
        });
        fetchDevices(page, searchTerm);
      } else {
        setError(data.error || 'Failed to create device');
      }
    } catch (err) {
      setError('Failed to create device: ' + err.message);
    }
  };

  const handleUpdateDevice = async () => {
    try {
      const response = await fetch(`http://localhost:8080/api/devices/update/${selectedDevice.deviceId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(selectedDevice)
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        setShowEditModal(false);
        setSelectedDevice(null);
        fetchDevices(page, searchTerm);
      } else {
        setError(data.error || 'Failed to update device');
      }
    } catch (err) {
      setError('Failed to update device: ' + err.message);
    }
  };

  const handleDeleteDevice = async (deviceId) => {
    if (!window.confirm('Are you sure you want to delete this device? This action cannot be undone.')) return;

    try {
      const response = await fetch(`http://localhost:8080/api/devices/delete/${deviceId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const data = await response.json();
      
      if (response.ok && data.success) {
        fetchDevices(page, searchTerm);
      } else {
        setError(data.error || 'Failed to delete device');
      }
    } catch (err) {
      setError('Failed to delete device: ' + err.message);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchDevices(page, searchTerm);
      if (fetchUser) await fetchUser();
    } catch (err) {
      console.error('Failed to refresh:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setPage(0);
    fetchDevices(0, '');
  };

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'Never';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return dateString;
    }
  };

  // Format registration date
  const formatRegistrationDate = (dateString) => {
    if (!dateString) return 'Unknown';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (e) {
      return dateString;
    }
  };

  // Calculate device status
  const getDeviceStatus = (lastReportedAt) => {
    if (!lastReportedAt) return { status: 'offline', text: 'Offline', color: 'text-red-400', bg: 'bg-red-500' };
    
    const lastReported = new Date(lastReportedAt);
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    if (lastReported > fiveMinutesAgo) {
      return { status: 'online', text: 'Online', color: 'text-green-400', bg: 'bg-green-500' };
    } else {
      return { status: 'offline', text: 'Offline', color: 'text-red-400', bg: 'bg-red-500' };
    }
  };

  if (loading && devices.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-red-500 border-t-transparent mb-6"></div>
          <h2 className="text-2xl font-bold text-white mb-2">Loading Devices</h2>
          <p className="text-gray-300">Initializing device management...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <DashboardHeader
        title="Device Management"
        subtitle="Track, manage, and monitor all security devices"
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 mt-16 lg:mt-0">
        <div className="max-w-7xl mx-auto">
          {/* Search Section */}
          <div className="mb-6">
            <div className="bg-gradient-to-r from-red-900/20 to-pink-900/20 backdrop-blur-sm rounded-xl border border-red-900/30 p-4">
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                {/* Search Bar */}
                <div className="flex-1">
                  <div className="relative">
                    <div className="absolute inset-0 bg-gradient-to-r from-red-600/10 to-pink-600/10 rounded-xl blur-sm"></div>
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        placeholder="Search by any value - IMEI, serial, model, name, email, or date..."
                        value={searchTerm}
                        onChange={handleSearchChange}
                        className="flex-1 px-4 py-3 bg-gray-900/80 backdrop-blur-sm border border-red-900/30 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      />
                      {searchTerm && (
                        <button
                          onClick={handleClearSearch}
                          className="absolute right-0 px-4 py-3 bg-red-900/30 hover:bg-red-800/40 text-red-300 rounded-r-xl border border-red-900/30 hover:border-red-800/40 transition-colors"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-gray-400 text-xs mt-2 ml-1">
                    Search works across all columns with partial matching
                  </p>
                </div>

                {/* Add Device Button */}
                <button
                  onClick={() => setShowAddModal(true)}
                  className="px-5 py-3 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-xl font-medium transition-all flex items-center justify-center space-x-2 shadow-lg shadow-red-900/30 hover:shadow-xl hover:shadow-red-900/40 whitespace-nowrap"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
                  </svg>
                  <span>Add New Device</span>
                </button>
              </div>
            </div>

            {/* Search Results Info */}
            {searchTerm && (
              <div className="mt-3 flex items-center justify-between text-sm">
                <div className="text-gray-300">
                  Found <span className="font-bold text-white">{totalElements}</span> device{totalElements !== 1 ? 's' : ''} 
                  {searchTerm && ` for "${searchTerm}"`}
                </div>
                <button
                  onClick={handleClearSearch}
                  className="text-red-300 hover:text-white hover:bg-red-900/20 px-3 py-1 rounded-lg transition-colors"
                >
                  Clear Search
                </button>
              </div>
            )}
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-6 bg-red-900/20 backdrop-blur-sm border border-red-800/30 rounded-xl p-4 animate-fadeIn">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-red-700/20 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                  </div>
                  <div>
                    <p className="text-red-300 font-medium">Error</p>
                    <p className="text-red-400/80 text-sm">{error}</p>
                  </div>
                </div>
                <button onClick={() => setError('')} className="text-red-400 hover:text-red-300">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            </div>
          )}

          {/* Devices Table */}
          <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl border border-red-900/30 overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full min-w-full">
                <thead className="bg-gradient-to-r from-red-900/20 to-pink-900/20">
                  <tr>
                    <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                        </svg>
                        <span>Device Info</span>
                      </div>
                    </th>
                    <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        <span>Identification</span>
                      </div>
                    </th>
                    <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                        </svg>
                        <span>Owner & Status</span>
                      </div>
                    </th>
                    <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"></path>
                        </svg>
                        <span>Actions</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-red-900/20">
                  {devices.map((device) => {
                    const status = getDeviceStatus(device.lastReportedAt);
                    return (
                      <tr 
                        key={device.deviceId} 
                        className="hover:bg-gradient-to-r hover:from-red-900/5 hover:to-pink-900/5 transition-all duration-200 group"
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-lg flex items-center justify-center">
                              <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                              </svg>
                            </div>
                            <div>
                              <p className="font-medium text-white">{device.deviceName || device.model || 'Unnamed Device'}</p>
                              <div className="flex items-center space-x-2 mt-1">
                                <span className="text-xs px-2 py-0.5 bg-gray-800/50 text-gray-300 rounded">
                                  {device.model}
                                </span>
                                <span className="text-xs px-2 py-0.5 bg-gray-800/50 text-gray-300 rounded">
                                  {device.deviceType || 'MOBILE'}
                                </span>
                                <span className="text-xs px-2 py-0.5 bg-blue-800/30 text-blue-300 rounded">
                                  Reg: {formatRegistrationDate(device.registrationDate)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <div className="space-y-2">
                            <div className="font-mono text-sm text-gray-300 bg-gray-800/30 px-3 py-1.5 rounded-lg">
                              IMEI: {device.imei}
                            </div>
                            {device.serialNumber && (
                              <div className="font-mono text-xs text-gray-400 bg-gray-800/20 px-3 py-1 rounded">
                                Serial: {device.serialNumber}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <div className={`w-2 h-2 rounded-full ${status.bg} animate-pulse`}></div>
                              <span className={`text-sm font-medium ${status.color}`}>
                                {status.text}
                              </span>
                            </div>
                            <div className="text-xs text-gray-500">
                              Last Seen: {device.lastReportedAt ? formatDate(device.lastReportedAt) : 'Never'}
                            </div>
                            {device.primaryUser && (
                              <div className="text-xs text-cyan-300 bg-cyan-900/20 px-2 py-1 rounded inline-block">
                                {device.primaryUser.email || 'No Owner'}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => {
                                setSelectedDevice(device);
                                setShowEditModal(true);
                              }}
                              className="p-2 text-gray-400 hover:text-yellow-400 hover:bg-gradient-to-r hover:from-yellow-900/10 hover:to-yellow-800/10 rounded-lg transition-all border border-transparent hover:border-yellow-700/30"
                              title="Edit Device"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                              </svg>
                            </button>
                            <button
                              onClick={() => navigate(`/tracking/${device.deviceId}`)}
                              className="p-2 text-gray-400 hover:text-green-400 hover:bg-gradient-to-r hover:from-green-900/10 hover:to-emerald-800/10 rounded-lg transition-all border border-transparent hover:border-green-700/30"
                              title="Track Device"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDeleteDevice(device.deviceId)}
                              className="p-2 text-gray-400 hover:text-red-400 hover:bg-gradient-to-r hover:from-red-900/10 hover:to-red-800/10 rounded-lg transition-all border border-transparent hover:border-red-700/30"
                              title="Delete Device"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Empty State */}
            {devices.length === 0 && !loading && (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-gray-800/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-white mb-2">
                  {searchTerm ? 'No Devices Found' : 'No Devices Registered'}
                </h3>
                <p className="text-gray-400 mb-4">
                  {searchTerm 
                    ? 'Try a different search term or clear the search'
                    : 'Start by adding your first security device'
                  }
                </p>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="px-5 py-2.5 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-lg font-medium transition-all text-sm"
                >
                  Add First Device
                </button>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-red-900/30 bg-gradient-to-r from-red-900/5 to-pink-900/5">
                <div className="flex items-center space-x-2 text-sm mb-4 sm:mb-0">
                  <span className="text-gray-400">Showing</span>
                  <span className="text-white font-medium">
                    {devices.length > 0 ? (page * 10 + 1) : 0}
                  </span>
                  <span className="text-gray-400">to</span>
                  <span className="text-white font-medium">
                    {Math.min((page + 1) * 10, totalElements)}
                  </span>
                  <span className="text-gray-400">of</span>
                  <span className="text-white font-medium">{totalElements}</span>
                  <span className="text-gray-400">devices</span>
                </div>
                
                <div className="flex items-center space-x-4">
                  <button
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="px-4 py-2 bg-gradient-to-r from-red-900/10 to-pink-900/10 hover:from-red-900/20 hover:to-pink-900/20 disabled:opacity-50 disabled:cursor-not-allowed text-gray-300 rounded-lg transition-all border border-red-900/30 flex items-center space-x-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path>
                    </svg>
                    <span>Previous</span>
                  </button>
                  
                  <div className="flex items-center space-x-2">
                    <span className="text-gray-400">Page</span>
                    <span className="text-white font-medium">{page + 1}</span>
                    <span className="text-gray-400">of</span>
                    <span className="text-white font-medium">{totalPages}</span>
                  </div>
                  
                  <button
                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={page >= totalPages - 1}
                    className="px-4 py-2 bg-gradient-to-r from-red-900/10 to-pink-900/10 hover:from-red-900/20 hover:to-pink-900/20 disabled:opacity-50 disabled:cursor-not-allowed text-gray-300 rounded-lg transition-all border border-red-900/30 flex items-center space-x-2"
                  >
                    <span>Next</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Stats Summary */}
          {devices.length > 0 && !searchTerm && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
              <div className="bg-gradient-to-r from-red-900/20 to-pink-900/20 backdrop-blur-sm rounded-xl border border-red-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Total Devices</p>
                    <p className="text-2xl font-bold text-white">{totalElements}</p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-red-600/20 to-pink-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-blue-900/20 to-cyan-900/20 backdrop-blur-sm rounded-xl border border-blue-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Online Devices</p>
                    <p className="text-2xl font-bold text-white">
                      {devices.filter(d => getDeviceStatus(d.lastReportedAt).status === 'online').length}
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-green-900/20 to-emerald-900/20 backdrop-blur-sm rounded-xl border border-green-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Active Today</p>
                    <p className="text-2xl font-bold text-white">
                      {devices.filter(d => {
                        if (!d.lastReportedAt) return false;
                        const today = new Date();
                        const lastReported = new Date(d.lastReportedAt);
                        return lastReported.toDateString() === today.toDateString();
                      }).length}
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-green-600/20 to-emerald-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-purple-900/20 to-violet-900/20 backdrop-blur-sm rounded-xl border border-purple-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Assigned Devices</p>
                    <p className="text-2xl font-bold text-white">
                      {devices.filter(d => d.primaryUser !== null).length}
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-purple-600/20 to-violet-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Add Device Modal */}
          {showAddModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-gradient-to-br from-gray-900 to-gray-950 border border-red-900/30 rounded-xl w-full max-w-md max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                <div className="p-6 border-b border-red-900/30 bg-gradient-to-r from-red-900/10 to-pink-900/10 flex-shrink-0">
                  <h2 className="text-xl font-bold text-white">Add New Device</h2>
                  <p className="text-gray-400 text-sm mt-1">Register a new security device</p>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Device Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={newDevice.deviceName}
                      onChange={(e) => setNewDevice({...newDevice, deviceName: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      placeholder="e.g., John's iPhone"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      IMEI Number *
                    </label>
                    <input
                      type="text"
                      value={newDevice.imei}
                      onChange={(e) => setNewDevice({...newDevice, imei: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      placeholder="Enter 15-digit IMEI"
                      maxLength="15"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Serial Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={newDevice.serialNumber}
                      onChange={(e) => setNewDevice({...newDevice, serialNumber: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      placeholder="Enter serial number"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Device Model *
                    </label>
                    <input
                      type="text"
                      value={newDevice.model}
                      onChange={(e) => setNewDevice({...newDevice, model: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      placeholder="e.g., iPhone 14, Galaxy S23"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Device Type
                    </label>
                    <select
                      value={newDevice.deviceType}
                      onChange={(e) => setNewDevice({...newDevice, deviceType: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                    >
                      <option value="MOBILE">Mobile Phone</option>
                      <option value="TABLET">Tablet</option>
                      <option value="LAPTOP">Laptop</option>
                      <option value="VEHICLE">Vehicle Tracker</option>
                      <option value="ASSET">Asset Tracker</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>
                
                <div className="p-6 border-t border-red-900/30 flex space-x-3 flex-shrink-0">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 py-3 bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 rounded-lg transition-all border border-gray-700/50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCreateDevice}
                    className="flex-1 py-3 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-lg transition-all shadow-lg shadow-red-900/30 disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={!newDevice.imei.trim() || !newDevice.model.trim()}
                  >
                    Create Device
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Edit Device Modal */}
          {showEditModal && selectedDevice && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-gradient-to-br from-gray-900 to-gray-950 border border-red-900/30 rounded-xl w-full max-w-md max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                <div className="p-6 border-b border-red-900/30 bg-gradient-to-r from-yellow-900/10 to-amber-900/10 flex-shrink-0">
                  <h2 className="text-xl font-bold text-white">Edit Device</h2>
                  <p className="text-gray-400 text-sm mt-1">Update device information</p>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Device Name
                    </label>
                    <input
                      type="text"
                      value={selectedDevice.deviceName || ''}
                      onChange={(e) => setSelectedDevice({...selectedDevice, deviceName: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-yellow-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      IMEI Number
                    </label>
                    <input
                      type="text"
                      value={selectedDevice.imei}
                      onChange={(e) => setSelectedDevice({...selectedDevice, imei: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-yellow-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                      maxLength="15"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Serial Number
                    </label>
                    <input
                      type="text"
                      value={selectedDevice.serialNumber || ''}
                      onChange={(e) => setSelectedDevice({...selectedDevice, serialNumber: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-yellow-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Device Model
                    </label>
                    <input
                      type="text"
                      value={selectedDevice.model}
                      onChange={(e) => setSelectedDevice({...selectedDevice, model: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-yellow-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Device Type
                    </label>
                    <select
                      value={selectedDevice.deviceType || 'MOBILE'}
                      onChange={(e) => setSelectedDevice({...selectedDevice, deviceType: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-yellow-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                    >
                      <option value="MOBILE">Mobile Phone</option>
                      <option value="TABLET">Tablet</option>
                      <option value="LAPTOP">Laptop</option>
                      <option value="VEHICLE">Vehicle Tracker</option>
                      <option value="ASSET">Asset Tracker</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>
                
                <div className="p-6 border-t border-red-900/30 flex space-x-3 flex-shrink-0">
                  <button
                    onClick={() => setShowEditModal(false)}
                    className="flex-1 py-3 bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 rounded-lg transition-all border border-gray-700/50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUpdateDevice}
                    className="flex-1 py-3 bg-gradient-to-r from-yellow-600 to-amber-500 hover:from-yellow-700 hover:to-amber-600 text-gray-900 rounded-lg transition-all shadow-lg shadow-yellow-900/30 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={!selectedDevice.imei.trim() || !selectedDevice.model.trim()}
                  >
                    Update Device
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Devices;