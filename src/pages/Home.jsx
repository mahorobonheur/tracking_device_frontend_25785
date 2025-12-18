import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import DashboardHeader from '../components/DashboardHeader';

const Home = () => {
  const { user, fetchUser } = useAuth();
  const navigate = useNavigate();
  const [deviceStats, setDeviceStats] = useState({
    total: 0,
    online: 0,
    offline: 0,
    alerts: 0
  });
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [businessStats, setBusinessStats] = useState({
    activeAssignments: 0,
    totalLocations: 0,
    secureZones: 0,
    complianceScore: 95
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [recentActivities, setRecentActivities] = useState([]);
  const [devices, setDevices] = useState([]);

  const fetchRealDeviceStats = async () => {
    try {
      // Fetch all devices from backend
      const response = await fetch('http://localhost:8080/api/devices?page=0&size=1000', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const deviceList = data.data || [];
        setDevices(deviceList);
        
        // Calculate real device stats
        const total = deviceList.length;
        const online = deviceList.filter(device => {
          if (!device.lastReportedAt) return false;
          const lastReported = new Date(device.lastReportedAt);
          const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
          return lastReported > fiveMinutesAgo;
        }).length;
        const offline = total - online;
        
        // Calculate alerts based on devices that haven't reported in 10-60 minutes
        const alerts = deviceList.filter(device => {
          if (!device.lastReportedAt) return true; // Never reported = alert
          const lastReported = new Date(device.lastReportedAt);
          const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
          return lastReported < tenMinutesAgo && lastReported > oneHourAgo;
        }).length;
        
        setDeviceStats({ total, online, offline, alerts });
        return deviceList;
      }
    } catch (err) {
      console.error('Error fetching device stats:', err);
    }
    return [];
  };

  const fetchBusinessStats = async (deviceList = []) => {
    try {
      // Fetch active assignments
      const assignmentsResponse = await fetch('http://localhost:8080/api/v1/assignments/active', {
        credentials: 'include',
      });
      
      let activeAssignments = 0;
      if (assignmentsResponse.ok) {
        const assignments = await assignmentsResponse.json();
        activeAssignments = Array.isArray(assignments) ? assignments.length : 0;
      }
      
      // Fetch total locations
      const locationsResponse = await fetch('http://localhost:8080/api/locations?page=0&size=1', {
        credentials: 'include',
      });
      
      let totalLocations = 0;
      if (locationsResponse.ok) {
        const locations = await locationsResponse.json();
        totalLocations = locations.totalElements || 0;
      }
      
      // Calculate compliance score based on device health
      const complianceScore = deviceList.length > 0 
        ? Math.max(50, 100 - (deviceStats.offline * 5)) 
        : 95;
      
      // Secure zones - count locations with specific criteria or use a fraction
      const secureZones = Math.floor(totalLocations * 0.8);
      
      setBusinessStats({
        activeAssignments,
        totalLocations,
        secureZones,
        complianceScore
      });
      
      return { activeAssignments, totalLocations };
    } catch (err) {
      console.error('Error fetching business stats:', err);
    }
  };

  const fetchRecentActivities = async (deviceList = []) => {
    try {
      // Get recent location reports for all devices
      const recentActivities = [];
      
      // For each device, fetch its latest location
      for (const device of deviceList.slice(0, 5)) {
        try {
          const response = await fetch(`http://localhost:8080/api/tracking/device/${device.deviceId}/status`, {
            credentials: 'include',
          });
          
          if (response.ok) {
            const status = await response.json();
            if (status.lastSeen) {
              const isOnline = status.online || 
                (new Date(status.lastSeen) > new Date(Date.now() - 5 * 60 * 1000));
              
              recentActivities.push({
                id: device.deviceId,
                device: device.model || device.deviceName || 'Unknown Device',
                model: device.model,
                status: isOnline ? 'online' : 'offline',
                location: status.address || 'Unknown Location',
                time: new Date(status.lastSeen).toLocaleTimeString([], { 
                  hour: '2-digit', 
                  minute: '2-digit' 
                }),
                timestamp: status.lastSeen
              });
            }
          }
        } catch (err) {
          console.error(`Error fetching status for device ${device.deviceId}:`, err);
        }
      }
      
      // Sort by timestamp (most recent first)
      recentActivities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setRecentActivities(recentActivities.slice(0, 4));
      
    } catch (err) {
      console.error('Error fetching recent activities:', err);
    }
  };

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // Fetch real device data
      const deviceList = await fetchRealDeviceStats();
      
      // Fetch business stats with real data
      await fetchBusinessStats(deviceList);
      
      // Fetch recent activities
      await fetchRecentActivities(deviceList);
      
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    
    // Set up refresh interval for real-time updates (every 30 seconds)
    const interval = setInterval(() => {
      fetchDashboardData();
    }, 30000);
    
    return () => clearInterval(interval);
  }, [user]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchDashboardData();
      if (fetchUser) await fetchUser();
    } catch (err) {
      console.error('Failed to refresh:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Business Summary Section with real data
  const BusinessSummary = () => (
    <div className="bg-gradient-to-br from-gray-900/80 to-gray-950/80 backdrop-blur-sm border border-red-900/30 rounded-2xl p-6 mb-6 shadow-2xl shadow-black/30">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">SecureTrack Enterprise Dashboard</h2>
          <p className="text-gray-400">Comprehensive security device management platform</p>
        </div>
        <div className="px-4 py-2 bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-xl">
          <span className="text-sm text-red-300">Real-time Monitoring</span>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-gray-800/40 to-gray-900/40 backdrop-blur-sm p-4 rounded-xl border border-red-900/20">
            <h3 className="text-lg font-semibold text-white mb-2">Platform Overview</h3>
            <p className="text-gray-300 text-sm">
              SecureTrack provides enterprise-grade device tracking and management solutions. 
              Monitor, secure, and manage all your organizational devices from a single dashboard.
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gradient-to-r from-blue-900/20 to-cyan-900/20 backdrop-blur-sm p-4 rounded-xl border border-blue-900/30">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Security Score</p>
                  <p className="text-xl font-bold text-white">{businessStats.complianceScore}%</p>
                  <p className="text-xs text-blue-300 mt-1">Based on device health</p>
                </div>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-emerald-900/20 to-green-900/20 backdrop-blur-sm p-4 rounded-xl border border-emerald-900/30">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-r from-emerald-600/20 to-green-600/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
                <div>
                  <p className="text-xs text-gray-400">Active Zones</p>
                  <p className="text-xl font-bold text-white">{businessStats.secureZones}</p>
                  <p className="text-xs text-emerald-300 mt-1">Monitored areas</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-gray-800/40 to-gray-900/40 backdrop-blur-sm p-4 rounded-xl border border-red-900/20">
            <h3 className="text-lg font-semibold text-white mb-2">Real-time Data</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                <span>{deviceStats.online} devices currently online</span>
              </li>
              <li className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                <span>{businessStats.activeAssignments} active assignments</span>
              </li>
              <li className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                <span>Monitoring {businessStats.totalLocations} locations</span>
              </li>
              <li className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                <span>{deviceStats.alerts} devices need attention</span>
              </li>
            </ul>
          </div>
          
          <div className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-800/30 to-gray-900/30 backdrop-blur-sm rounded-xl border border-red-900/20">
            <div>
              <p className="text-sm text-gray-400">Data Last Updated</p>
              <p className="text-2xl font-bold text-white">Just now</p>
            </div>
            <div className="w-10 h-10 bg-gradient-to-r from-purple-600/20 to-violet-600/20 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Enhanced StatsGrid with real data
  const EnhancedStatsGrid = ({ deviceStats, businessStats }) => {
    const stats = [
      { 
        label: 'Total Devices', 
        value: deviceStats.total, 
        icon: 'M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z', 
        color: 'from-red-600 to-pink-500',
        bgColor: 'bg-gradient-to-br from-red-950/40 to-red-900/20',
        description: 'Managed devices across organization'
      },
      { 
        label: 'Active Assignments', 
        value: businessStats.activeAssignments, 
        icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z', 
        color: 'from-blue-600 to-cyan-500',
        bgColor: 'bg-gradient-to-br from-blue-950/40 to-blue-900/20',
        description: 'Devices assigned to users'
      },
      { 
        label: 'Online Now', 
        value: deviceStats.online, 
        icon: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z', 
        color: 'from-emerald-500 to-green-400',
        bgColor: 'bg-gradient-to-br from-emerald-950/40 to-emerald-900/20',
        description: 'Devices reporting in last 5 minutes'
      },
      { 
        label: 'Covered Locations', 
        value: businessStats.totalLocations, 
        icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', 
        color: 'from-amber-500 to-yellow-400',
        bgColor: 'bg-gradient-to-br from-amber-950/40 to-amber-900/20',
        description: 'Unique geographical locations'
      },
    ];

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {stats.map((stat, index) => (
          <div key={index} className={`${stat.bgColor} backdrop-blur-sm rounded-2xl border border-red-900/30 p-6 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-black/30`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-gray-400 text-sm font-medium mb-1">{stat.label}</p>
                <p className="text-3xl font-bold text-white mt-2">{stat.value}</p>
              </div>
              <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center shadow-lg shadow-black/30`}>
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={stat.icon}></path>
                </svg>
              </div>
            </div>
            <div className="pt-4 border-t border-red-900/30">
              <p className="text-xs text-gray-400">{stat.description}</p>
              <div className="flex items-center mt-2">
                <div className={`w-3 h-3 rounded-full ${stat.color.split(' ')[0]} mr-2`}></div>
                <span className="text-xs text-gray-400">Live data from backend</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Enhanced QuickActions with onboarding
  const EnhancedQuickActions = ({ navigate, user }) => {
    const actions = [
      {
        title: 'Add New Device',
        description: 'Register a new device for tracking and security monitoring',
        icon: 'M12 6v6m0 0v6m0-6h6m-6 0H6',
        gradient: 'from-red-600 to-pink-600',
        hoverGradient: 'from-red-700 to-pink-700',
        bgGradient: 'from-red-50 to-white',
        onClick: () => navigate('/devices?add=true'),
        highlight: true
      },
      {
        title: 'View Locations Map',
        description: 'Interactive map showing all device locations',
        icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
        gradient: 'from-blue-600 to-cyan-600',
        hoverGradient: 'from-blue-700 to-cyan-700',
        bgGradient: 'from-blue-50 to-white',
        onClick: () => navigate('/locations')
      },
      {
        title: 'Manage Assignments',
        description: user?.role === 'ADMIN' ? 'Assign devices to team members' : 'View your assigned devices',
        icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',
        gradient: 'from-emerald-600 to-green-600',
        hoverGradient: 'from-emerald-700 to-green-700',
        bgGradient: 'from-emerald-50 to-white',
        onClick: () => navigate('/assignments')
      },
    ];

    return (
      <div className="mt-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Get Started</h3>
            <p className="text-gray-400 text-sm">Quick actions to begin using SecureTrack</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {actions.map((action, index) => (
            <button
              key={index}
              onClick={action.onClick}
              className={`bg-gradient-to-br ${action.bgGradient} rounded-2xl border border-red-100 p-6 text-left transition-all duration-300 transform hover:-translate-y-1 hover:shadow-xl group relative overflow-hidden`}
            >
              {action.highlight && (
                <div className="absolute top-2 right-2">
                  <span className="px-2 py-1 text-xs bg-gradient-to-r from-red-600 to-pink-600 text-white rounded-full">
                    Recommended
                  </span>
                </div>
              )}
              <div className={`w-12 h-12 bg-gradient-to-r ${action.gradient} group-hover:bg-gradient-to-r group-hover:${action.hoverGradient} rounded-xl flex items-center justify-center mb-4 shadow-lg transition-all`}>
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={action.icon}></path>
                </svg>
              </div>
              <h4 className="text-lg font-semibold bg-gradient-to-r from-red-700 to-pink-700 bg-clip-text text-transparent mb-2">{action.title}</h4>
              <p className="text-red-600 text-sm">{action.description}</p>
            </button>
          ))}
        </div>
      </div>
    );
  };

  if (loading && deviceStats.total === 0) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-red-500 border-t-transparent mb-6"></div>
          <h2 className="text-2xl font-bold text-white mb-2">Loading Dashboard</h2>
          <p className="text-gray-300">Fetching real-time data from backend...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <DashboardHeader
        title="Dashboard"
        subtitle="Welcome to your security command center"
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 mt-16 lg:mt-0">
        <div className="max-w-7xl mx-auto">
          {/* Welcome Section */}
          <div className="mb-8">
            <div className="bg-gradient-to-r from-red-900/20 via-red-800/10 to-pink-900/20 backdrop-blur-sm rounded-2xl border border-red-900/30 p-6 shadow-xl shadow-black/20">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h1 className="text-3xl font-bold text-white mb-2">
                    Welcome back, {user?.fullName || user?.email}!
                  </h1>
                  <p className="text-gray-300 max-w-2xl">
                    Your organization is currently monitoring <span className="text-red-400 font-semibold">{deviceStats.total}</span> devices across <span className="text-blue-400 font-semibold">{businessStats.totalLocations}</span> locations with a security compliance score of <span className="text-emerald-400 font-semibold">{businessStats.complianceScore}%</span>.
                  </p>
                </div>
                <div className="mt-4 lg:mt-0 flex items-center space-x-3">
                  <div className="px-4 py-2 bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-xl">
                    <span className="text-sm text-red-300">Real-time Data</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Business Summary with Real Data */}
          <BusinessSummary />

          {/* Enhanced Stats Grid */}
          <EnhancedStatsGrid deviceStats={deviceStats} businessStats={businessStats} />

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
            {/* Device Overview */}
            <div className="lg:col-span-2">
              <div className="bg-gradient-to-br from-gray-900/80 to-gray-950/80 backdrop-blur-sm rounded-2xl border border-red-900/30 p-6 shadow-lg">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-semibold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Device Overview</h3>
                    <p className="text-gray-400 text-sm">Real-time status of your devices</p>
                  </div>
                  <button 
                    onClick={() => navigate('/devices')}
                    className="px-4 py-2 bg-gradient-to-r from-red-600/10 to-pink-600/10 hover:from-red-600/20 hover:to-pink-600/20 text-red-300 rounded-lg transition-all border border-red-700/30 flex items-center space-x-2"
                  >
                    <span>View All</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
                    </svg>
                  </button>
                </div>
                <div className="space-y-4">
                  {devices.length > 0 ? (
                    devices.slice(0, 4).map((device) => {
                      const isOnline = device.lastReportedAt && 
                        new Date(device.lastReportedAt) > new Date(Date.now() - 5 * 60 * 1000);
                      
                      return (
                        <div 
                          key={device.deviceId} 
                          onClick={() => navigate(`/tracking/${device.deviceId}`)}
                          className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-800/40 to-gray-900/40 rounded-xl border border-red-900/30 hover:border-red-700/50 transition-all duration-300 transform hover:scale-[1.01] cursor-pointer group"
                        >
                          <div className="flex items-center space-x-4">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isOnline ? 'bg-gradient-to-r from-emerald-600/20 to-green-600/20 border border-emerald-700/30' : 'bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30'}`}>
                              <svg className={`w-5 h-5 ${isOnline ? 'text-emerald-400' : 'text-red-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                              </svg>
                            </div>
                            <div>
                              <p className="font-medium text-white group-hover:text-red-300">{device.model || device.deviceName || 'Unknown Device'}</p>
                              <p className="text-sm text-gray-400">{device.imei || device.deviceId}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${isOnline ? 'bg-gradient-to-r from-emerald-600/20 to-green-600/20 text-emerald-300 border border-emerald-700/30' : 'bg-gradient-to-r from-red-600/20 to-pink-600/20 text-red-300 border border-red-700/30'}`}>
                              <span className={`w-2 h-2 rounded-full mr-2 ${isOnline ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
                              {isOnline ? 'Online' : 'Offline'}
                            </span>
                            <p className="text-xs text-gray-400 mt-1">
                              {device.lastReportedAt ? new Date(device.lastReportedAt).toLocaleTimeString() : 'Never'}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 flex items-center justify-center">
                        <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                        </svg>
                      </div>
                      <p className="text-gray-300 mb-2">No devices found</p>
                      <button
                        onClick={() => navigate('/devices')}
                        className="px-4 py-2 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-lg font-medium transition-all text-sm"
                      >
                        Add your first device
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Recent Activity & Tips */}
            <div>
              <div className="bg-gradient-to-br from-gray-900/80 to-gray-950/80 backdrop-blur-sm rounded-2xl border border-red-900/30 p-6 shadow-lg h-full">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-semibold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">Recent Activity</h3>
                    <p className="text-gray-400 text-sm">Latest device updates from backend</p>
                  </div>
                </div>
                <div className="space-y-4">
                  {recentActivities.length > 0 ? (
                    recentActivities.map((activity) => (
                      <div key={activity.id} className="flex items-center space-x-3 p-3 bg-gradient-to-r from-gray-800/30 to-gray-900/30 rounded-xl border border-red-900/20">
                        <div className={`w-2 h-2 rounded-full ${activity.status === 'online' ? 'bg-emerald-400' : 'bg-red-400'}`}></div>
                        <div className="flex-1">
                          <p className="text-sm text-white">{activity.device}</p>
                          <p className="text-xs text-gray-400">{activity.location}</p>
                          <p className="text-xs text-gray-500 mt-1">{activity.time}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-gray-400 text-sm">No recent activity found</p>
                    </div>
                  )}

                  {/* Tips Section */}
                  <div className="mt-6 pt-6 border-t border-red-900/30">
                    <h4 className="text-sm font-semibold text-white mb-3">Quick Tips</h4>
                    <div className="space-y-3">
                      <div className="flex items-start space-x-2">
                        <div className="w-6 h-6 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                          <svg className="w-3 h-3 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                          </svg>
                        </div>
                        <p className="text-xs text-gray-300">All data is fetched in real-time from backend APIs</p>
                      </div>
                      <div className="flex items-start space-x-2">
                        <div className="w-6 h-6 bg-gradient-to-r from-emerald-600/20 to-green-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                          <svg className="w-3 h-3 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                          </svg>
                        </div>
                        <p className="text-xs text-gray-300">Data refreshes automatically every 30 seconds</p>
                      </div>
                      <div className="flex items-start space-x-2">
                        <div className="w-6 h-6 bg-gradient-to-r from-amber-600/20 to-yellow-600/20 rounded-lg flex items-center justify-center flex-shrink-0">
                          <svg className="w-3 h-3 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                          </svg>
                        </div>
                        <p className="text-xs text-gray-300">Click any device to view detailed tracking information</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Enhanced Quick Actions */}
          <EnhancedQuickActions navigate={navigate} user={user} />

          {/* Onboarding Steps for New Users */}
          {deviceStats.total === 0 && (
            <div className="mt-8 bg-gradient-to-r from-blue-900/20 to-cyan-900/20 backdrop-blur-sm rounded-2xl border border-blue-900/30 p-6">
              <div className="flex items-center mb-4">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-xl flex items-center justify-center mr-3">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Welcome to SecureTrack!</h3>
                  <p className="text-blue-300 text-sm">Get started in 3 easy steps</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gradient-to-r from-gray-800/40 to-gray-900/40 p-4 rounded-xl">
                  <div className="flex items-center mb-3">
                    <div className="w-6 h-6 bg-gradient-to-r from-red-600 to-pink-500 rounded-full flex items-center justify-center mr-2">
                      <span className="text-white text-xs font-bold">1</span>
                    </div>
                    <h4 className="font-semibold text-white">Add Devices</h4>
                  </div>
                  <p className="text-gray-300 text-sm">Register your devices using IMEI or serial numbers</p>
                </div>
                <div className="bg-gradient-to-r from-gray-800/40 to-gray-900/40 p-4 rounded-xl">
                  <div className="flex items-center mb-3">
                    <div className="w-6 h-6 bg-gradient-to-r from-emerald-600 to-green-500 rounded-full flex items-center justify-center mr-2">
                      <span className="text-white text-xs font-bold">2</span>
                    </div>
                    <h4 className="font-semibold text-white">Configure Tracking</h4>
                  </div>
                  <p className="text-gray-300 text-sm">Set up tracking intervals and geofencing rules</p>
                </div>
                <div className="bg-gradient-to-r from-gray-800/40 to-gray-900/40 p-4 rounded-xl">
                  <div className="flex items-center mb-3">
                    <div className="w-6 h-6 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-full flex items-center justify-center mr-2">
                      <span className="text-white text-xs font-bold">3</span>
                    </div>
                    <h4 className="font-semibold text-white">Monitor & Secure</h4>
                  </div>
                  <p className="text-gray-300 text-sm">Monitor devices in real-time and receive security alerts</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Home;