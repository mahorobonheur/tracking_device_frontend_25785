import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import DashboardHeader from '../components/DashboardHeader';

const Assignments = () => {
  const { user, fetchUser } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [allDevices, setAllDevices] = useState([]);
  const [availableDevices, setAvailableDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [newAssignment, setNewAssignment] = useState({
    personId: '',
    deviceId: '',
    reason: ''
  });

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      // First, try to fetch assignments for current user
      let response = await fetch(`http://localhost:8080/api/v1/assignments/current?personId=${user?.userId}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      console.log('Fetching assignments for user:', user?.userId);
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to fetch assignments: ${response.status} ${errorText}`);
      }
      
      let data = await response.json();
      console.log('Assignments data:', data);
      
      // If user is admin, also fetch all assignments
      if (user?.role === 'ADMIN') {
        try {
          const allAssignmentsResponse = await fetch('http://localhost:8080/api/v1/assignments/all', {
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            }
          });
          
          if (allAssignmentsResponse.ok) {
            const allData = await allAssignmentsResponse.json();
            console.log('All assignments data:', allData);
            // Combine or replace with all assignments for admin
            if (allData.length > 0) {
              data = allData;
            }
          }
        } catch (adminErr) {
          console.log('Could not fetch all assignments, using current user only');
        }
      }
      
      setAssignments(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      console.error('Error fetching assignments:', err);
      setError(err.message);
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async () => {
    setLoadingUsers(true);
    try {
      const response = await fetch('http://localhost:8080/api/users?page=0&size=100', {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('Users data:', data);
        // Handle different response formats
        if (data.success && data.data) {
          setAllUsers(Array.isArray(data.data) ? data.data : []);
        } else if (data.content) {
          setAllUsers(Array.isArray(data.content) ? data.content : []);
        } else if (Array.isArray(data)) {
          setAllUsers(data);
        } else {
          setAllUsers([]);
        }
      } else {
        console.error('Failed to fetch users:', response.status);
        setAllUsers([]);
      }
    } catch (err) {
      console.error('Error fetching users:', err);
      setAllUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchAllDevices = async () => {
    setLoadingDevices(true);
    try {
      const response = await fetch('http://localhost:8080/api/devices?page=0&size=100', {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('Devices data:', data);
        // Handle different response formats
        let devices = [];
        if (data.success && data.data) {
          devices = Array.isArray(data.data) ? data.data : [];
        } else if (data.content) {
          devices = Array.isArray(data.content) ? data.content : [];
        } else if (Array.isArray(data)) {
          devices = data;
        } else {
          devices = [];
        }
        
        setAllDevices(devices);
        
        // Fetch current assignments to filter out already assigned devices
        try {
          const assignmentsResponse = await fetch('http://localhost:8080/api/v1/assignments/active', {
            credentials: 'include',
          });
          
          if (assignmentsResponse.ok) {
            const activeAssignments = await assignmentsResponse.json();
            console.log('Active assignments:', activeAssignments);
            
            // Get device IDs that are already assigned
            const assignedDeviceIds = activeAssignments.map(a => a.device?.deviceId).filter(id => id);
            
            // Filter out assigned devices
            const available = devices.filter(device => 
              !assignedDeviceIds.includes(device.deviceId)
            );
            
            setAvailableDevices(available);
            console.log('Available devices:', available);
          } else {
            setAvailableDevices(devices);
          }
        } catch (assignErr) {
          console.log('Could not fetch active assignments, showing all devices');
          setAvailableDevices(devices);
        }
      } else {
        console.error('Failed to fetch devices:', response.status);
        setAllDevices([]);
        setAvailableDevices([]);
      }
    } catch (err) {
      console.error('Error fetching devices:', err);
      setAllDevices([]);
      setAvailableDevices([]);
    } finally {
      setLoadingDevices(false);
    }
  };

  useEffect(() => {
    if (user?.userId) {
      fetchAssignments();
    }
  }, [user]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchAssignments();
      if (fetchUser) await fetchUser();
    } catch (err) {
      console.error('Failed to refresh:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleAssignDevice = async () => {
    if (!newAssignment.personId || !newAssignment.deviceId) {
      setError('Please select both a user and a device');
      return;
    }

    if (!newAssignment.reason.trim()) {
      setError('Please provide a reason for the assignment');
      return;
    }

    try {
      const response = await fetch(`http://localhost:8080/api/v1/assignments/assign?personId=${newAssignment.personId}&deviceId=${newAssignment.deviceId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: newAssignment.reason
      });

      const responseText = await response.text();
      console.log('Assign response:', response.status, responseText);

      if (response.ok) {
        // Try to parse as JSON, otherwise use as plain text
        try {
          const data = JSON.parse(responseText);
          if (data.assignmentId) {
            setSuccess(`Device assigned successfully to ${data.user?.fullName || 'user'}`);
          }
        } catch (e) {
          setSuccess('Device assigned successfully');
        }
        
        setShowAssignModal(false);
        setNewAssignment({ personId: '', deviceId: '', reason: '' });
        setError('');
        fetchAssignments(); // Refresh assignments
        fetchAllDevices(); // Refresh available devices
        fetchAllUsers(); // Refresh users
        
        // Clear success message after 3 seconds
        setTimeout(() => setSuccess(''), 3000);
      } else {
        // Parse error message from response
        let errorMessage = responseText;
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.message || errorData.error || responseText;
        } catch (e) {
          // If not JSON, use as is
        }
        
        setError(errorMessage || 'Failed to assign device. Please check if the device is already assigned to another user.');
      }
    } catch (err) {
      setError('Failed to assign device: ' + err.message);
    }
  };

  const handleReturnDevice = async (deviceId) => {
    if (!window.confirm('Are you sure you want to return this device?')) return;

    try {
      const response = await fetch(`http://localhost:8080/api/v1/assignments/return/${deviceId}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      const responseText = await response.text();
      console.log('Return response:', response.status, responseText);

      if (response.ok) {
        setSuccess('Device returned successfully');
        fetchAssignments();
        fetchAllDevices(); // Refresh available devices
        setError('');
        
        // Clear success message after 3 seconds
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(responseText || 'Failed to return device');
      }
    } catch (err) {
      setError('Failed to return device: ' + err.message);
    }
  };

  const openAssignModal = () => {
    setError('');
    setSuccess('');
    fetchAllUsers();
    fetchAllDevices(); // This will also fetch available devices
    setShowAssignModal(true);
  };

  // Group assignments by user for better display
  const groupedAssignments = assignments.reduce((acc, assignment) => {
    const userName = assignment.user?.fullName || 'Unknown User';
    if (!acc[userName]) {
      acc[userName] = [];
    }
    acc[userName].push(assignment);
    return acc;
  }, {});

  if (loading && assignments.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-red-500 border-t-transparent mb-6"></div>
          <h2 className="text-2xl font-bold text-white mb-2">Loading Assignments</h2>
          <p className="text-gray-300">Initializing assignment management...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <DashboardHeader
        title="Device Assignments"
        subtitle="Manage device assignments to users"
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 mt-16 lg:mt-0">
        <div className="max-w-7xl mx-auto">
          {/* Header Section */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white">Device Assignments</h1>
              <p className="text-gray-400">
                {user?.role === 'ADMIN' 
                  ? 'Manage all device assignments across the organization' 
                  : 'View your assigned devices'}
              </p>
            </div>

            <button
              onClick={openAssignModal}
              className="px-5 py-3 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-xl font-medium transition-all flex items-center space-x-2 shadow-lg shadow-red-900/30 hover:shadow-xl hover:shadow-red-900/40 whitespace-nowrap"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
              </svg>
              <span>Assign Device</span>
            </button>
          </div>

          {/* Success Alert */}
          {success && (
            <div className="mb-6 bg-green-900/20 backdrop-blur-sm border border-green-800/30 rounded-xl p-4 animate-fadeIn">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-green-700/20 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-green-300 font-medium">Success</p>
                  <p className="text-green-400/80 text-sm">{success}</p>
                </div>
                <button onClick={() => setSuccess('')} className="text-green-400 hover:text-green-300">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="mb-6 bg-red-900/20 backdrop-blur-sm border border-red-800/30 rounded-xl p-4 animate-fadeIn">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-red-700/20 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-red-300 font-medium">Error</p>
                  <p className="text-red-400/80 text-sm">{error}</p>
                </div>
                <button onClick={() => setError('')} className="text-red-400 hover:text-red-300">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </button>
              </div>
            </div>
          )}

          {/* Assignment Stats */}
          {assignments.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-gradient-to-r from-red-900/20 to-pink-900/20 backdrop-blur-sm rounded-xl border border-red-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Total Assignments</p>
                    <p className="text-2xl font-bold text-white">{assignments.length}</p>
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
                    <p className="text-sm text-gray-400">Active Users</p>
                    <p className="text-2xl font-bold text-white">
                      {Object.keys(groupedAssignments).length}
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                    </svg>
                  </div>
                </div>
              </div>
              
              <div className="bg-gradient-to-r from-green-900/20 to-emerald-900/20 backdrop-blur-sm rounded-xl border border-green-900/30 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-400">Available Devices</p>
                    <p className="text-2xl font-bold text-white">
                      {availableDevices.length}
                    </p>
                  </div>
                  <div className="w-10 h-10 bg-gradient-to-r from-green-600/20 to-emerald-600/20 rounded-lg flex items-center justify-center">
                    <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Assignments by User */}
          {Object.keys(groupedAssignments).length > 0 ? (
            <div className="space-y-6">
              {Object.entries(groupedAssignments).map(([userName, userAssignments]) => (
                <div key={userName} className="bg-gradient-to-br from-gray-900/50 to-gray-950/50 backdrop-blur-sm border border-red-900/20 rounded-2xl p-6">
                  {/* User Header */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 border border-blue-700/30 rounded-xl flex items-center justify-center">
                        <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-white">{userName}</h2>
                        <p className="text-gray-400">
                          {userAssignments[0]?.user?.email || 'No email'} • {userAssignments.length} device{userAssignments.length !== 1 ? 's' : ''} assigned
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-500/20 text-green-400">
                      Active
                    </span>
                  </div>

                  {/* User's Devices Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {userAssignments.map((assignment) => (
                      <div key={assignment.assignmentId} className="bg-gray-900/30 border border-red-900/20 hover:border-red-900/40 rounded-xl p-4 transition-all duration-200">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center space-x-2">
                            <div className="w-8 h-8 bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-lg flex items-center justify-center">
                              <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                              </svg>
                            </div>
                            <h3 className="font-bold text-white text-sm">{assignment.device?.model || 'Unknown Device'}</h3>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div>
                            <p className="text-xs text-gray-400">IMEI</p>
                            <p className="font-mono text-xs text-gray-300 bg-gray-800/30 px-2 py-1 rounded">
                              {assignment.device?.imei || 'N/A'}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-gray-400">Assigned</p>
                            <p className="text-xs text-gray-300">
                              {assignment.assignmentDate ? new Date(assignment.assignmentDate).toLocaleDateString() : 'N/A'}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-gray-400">Reason</p>
                            <p className="text-xs text-gray-300 truncate" title={assignment.reason}>
                              {assignment.reason || 'No reason provided'}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleReturnDevice(assignment.device?.deviceId)}
                          className="w-full mt-4 py-2 bg-gradient-to-r from-red-600/10 to-red-700/10 hover:from-red-600/20 hover:to-red-700/20 text-red-300 rounded-lg transition-all border border-red-700/30 flex items-center justify-center space-x-2 text-sm"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 15v-1a4 4 0 00-4-4H8m0 0l3 3m-3-3l3-3m9 14V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16l4-2 4 2 4-2 4 2z"></path>
                          </svg>
                          <span>Return Device</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : !loading ? (
            <div className="text-center py-12">
              <div className="w-24 h-24 bg-gray-800/50 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                </svg>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">No Assignments Found</h3>
              <p className="text-gray-400 mb-6">
                {user?.role === 'ADMIN' 
                  ? 'No devices are currently assigned to any users' 
                  : 'No devices are currently assigned to you'}
              </p>
              <button
                onClick={openAssignModal}
                className="px-6 py-3 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-xl font-medium transition-all"
              >
                Assign First Device
              </button>
            </div>
          ) : null}

          {/* Assign Device Modal */}
          {showAssignModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-gradient-to-br from-gray-900 to-gray-950 border border-red-900/30 rounded-xl w-full max-w-md max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                <div className="p-6 border-b border-red-900/30 bg-gradient-to-r from-red-900/10 to-pink-900/10 flex-shrink-0">
                  <h2 className="text-xl font-bold text-white">Assign Device</h2>
                  <p className="text-gray-400 text-sm mt-1">Assign a device to a user</p>
                </div>
                
                {/* Scrollable form area */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {/* User Selection */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                        </svg>
                        <span>Select User</span>
                      </div>
                    </label>
                    {loadingUsers ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-red-500 border-t-transparent"></div>
                      </div>
                    ) : (
                      <select
                        value={newAssignment.personId}
                        onChange={(e) => setNewAssignment({...newAssignment, personId: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      >
                        <option value="">Select a user...</option>
                        {allUsers.map((user) => (
                          <option key={user.userId} value={user.userId}>
                            {user.fullName || user.email} ({user.email}) {user.role ? `- ${user.role}` : ''}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  
                  {/* Device Selection - Only show available devices */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                        </svg>
                        <span>Select Available Device</span>
                        <span className="text-xs text-gray-400">
                          ({availableDevices.length} available)
                        </span>
                      </div>
                    </label>
                    {loadingDevices ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-red-500 border-t-transparent"></div>
                      </div>
                    ) : (
                      <select
                        value={newAssignment.deviceId}
                        onChange={(e) => setNewAssignment({...newAssignment, deviceId: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      >
                        <option value="">Select an available device...</option>
                        {availableDevices.length === 0 ? (
                          <option value="" disabled>No available devices. All devices are currently assigned.</option>
                        ) : (
                          availableDevices.map((device) => (
                            <option key={device.deviceId} value={device.deviceId}>
                              {device.model || device.imei} - {device.imei} {device.deviceName ? `(${device.deviceName})` : ''}
                            </option>
                          ))
                        )}
                      </select>
                    )}
                    {availableDevices.length === 0 && !loadingDevices && (
                      <p className="text-yellow-400 text-xs mt-2">
                        All devices are currently assigned. Please return a device first or add new devices.
                      </p>
                    )}
                  </div>
                  
                  {/* Reason Input */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        <span>Reason for Assignment</span>
                      </div>
                    </label>
                    <textarea
                      value={newAssignment.reason}
                      onChange={(e) => setNewAssignment({...newAssignment, reason: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      rows="3"
                      placeholder="Enter the reason for assigning this device (e.g., 'Field work', 'Temporary replacement', etc.)"
                    />
                  </div>
                </div>
                
                <div className="p-6 border-t border-red-900/30 flex space-x-3 flex-shrink-0">
                  <button
                    onClick={() => {
                      setShowAssignModal(false);
                      setNewAssignment({ personId: '', deviceId: '', reason: '' });
                      setError('');
                    }}
                    className="flex-1 py-3 bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 rounded-lg transition-all border border-gray-700/50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAssignDevice}
                    disabled={!newAssignment.personId || !newAssignment.deviceId || !newAssignment.reason.trim()}
                    className="flex-1 py-3 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-all shadow-lg shadow-red-900/30"
                  >
                    Assign Device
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

export default Assignments;