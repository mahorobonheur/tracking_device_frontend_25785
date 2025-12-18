// src/pages/Search.jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import DashboardHeader from '../components/DashboardHeader';
import { debounce } from 'lodash';

const Search = () => {
  const { user, fetchUser } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [page, setPage] = useState(0);
  const [size] = useState(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const searchContainerRef = useRef(null);
  const suggestionsRef = useRef(null);
  const searchInputRef = useRef(null);

  // Fetch search suggestions
  const fetchSuggestions = useCallback(
    debounce(async (prefix) => {
      if (prefix.length < 2) {
        setSuggestions([]);
        return;
      }

      try {
        const response = await fetch(
          `http://localhost:8080/api/search/suggestions?prefix=${encodeURIComponent(prefix)}`,
          {
            credentials: 'include',
          }
        );

        if (response.ok) {
          const data = await response.json();
          const allSuggestions = [
            ...(data.users || []),
            ...(data.devices || []),
            ...(data.locations || [])
          ];
          setSuggestions(allSuggestions.slice(0, 8));
        }
      } catch (err) {
        console.error('Error fetching suggestions:', err);
      }
    }, 300),
    []
  );

  // Real-time search as user types
  const performRealTimeSearch = useCallback(
    debounce(async (term, searchPage = 0) => {
      if (!term.trim()) {
        setSearchResults(null);
        setError('');
        return;
      }

      setLoading(true);
      setError('');
      setShowSuggestions(false);

      try {
        const response = await fetch(
          `http://localhost:8080/api/search/global?query=${encodeURIComponent(term)}&page=${searchPage}&size=${size}`,
          {
            credentials: 'include',
          }
        );

        if (!response.ok) {
          throw new Error(`Search failed: ${response.status}`);
        }

        const data = await response.json();
        setSearchResults(data);
        setTotalPages(data.users?.totalPages || 0);
        setTotalElements(data.summary?.total || 0);
        setPage(searchPage);
        setActiveTab('all');
        
      } catch (err) {
        setError(err.message || 'Search failed');
        console.error('Error searching:', err);
      } finally {
        setLoading(false);
      }
    }, 500),
    [size]
  );

  useEffect(() => {
    fetchSuggestions(searchTerm);
    
    // Only perform search if term is long enough
    if (searchTerm.trim().length >= 2) {
      performRealTimeSearch(searchTerm);
    } else {
      setSearchResults(null);
    }
  }, [searchTerm, fetchSuggestions, performRealTimeSearch]);

  // Click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSuggestionClick = (suggestion) => {
    setSearchTerm(suggestion);
    setShowSuggestions(false);
    searchInputRef.current?.focus();
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (searchTerm.trim().length >= 2) {
        await performRealTimeSearch(searchTerm, page);
      }
      if (fetchUser) await fetchUser();
    } catch (err) {
      console.error('Failed to refresh:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setSearchResults(null);
    setSuggestions([]);
    setShowSuggestions(false);
    setError('');
    setPage(0);
    searchInputRef.current?.focus();
  };

  const handleItemClick = (type, item) => {
    switch(type) {
      case 'user':
        navigate(`/users/${item.userId}`);
        break;
      case 'device':
        navigate(`/devices/edit/${item.deviceId}`);
        break;
      case 'alert':
        navigate(`/alerts/${item.id || item.alertId}`);
        break;
      case 'location':
        navigate(`/locations/${item.locationId}`);
        break;
      case 'assignment':
        navigate(`/assignments/${item.assignmentId}`);
        break;
      default:
        break;
    }
  };

  const handleTrackDevice = (deviceId, e) => {
    e.stopPropagation();
    navigate(`/tracking/${deviceId}`);
  };

  const handleEditDevice = (deviceId, e) => {
    e.stopPropagation();
    navigate(`/devices/edit/${deviceId}`);
  };

  const handleDeleteDevice = async (deviceId, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this device?')) return;

    try {
      const response = await fetch(`http://localhost:8080/api/devices/delete/${deviceId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (response.ok) {
        // Refresh search results
        if (searchTerm.trim().length >= 2) {
          performRealTimeSearch(searchTerm, page);
        }
      } else {
        throw new Error('Failed to delete device');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  // Helper functions for formatting
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getDeviceStatus = (lastReportedAt) => {
    if (!lastReportedAt) return 'offline';
    const lastReported = new Date(lastReportedAt);
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    return lastReported > fiveMinutesAgo ? 'online' : 'offline';
  };

  const getAlertStatusColor = (alert) => {
    if (alert.resolved) return 'bg-green-500/20 text-green-400 border-green-700/30';
    if (alert.alertType === 'GEOFENCE_VIOLATION') return 'bg-red-500/20 text-red-400 border-red-700/30';
    if (alert.alertType === 'LOW_BATTERY') return 'bg-yellow-500/20 text-yellow-400 border-yellow-700/30';
    return 'bg-blue-500/20 text-blue-400 border-blue-700/30';
  };

  // Calculate counts for tabs
  const getTabCounts = () => {
    if (!searchResults) return {};
    return {
      all: searchResults.summary?.total || 0,
      users: searchResults.summary?.users || 0,
      devices: searchResults.summary?.devices || 0,
      alerts: searchResults.summary?.alerts || 0,
      locations: searchResults.summary?.locations || 0,
      assignments: searchResults.summary?.assignments || 0
    };
  };

  const tabCounts = getTabCounts();

  // Sample search suggestions
  const sampleSearches = [
    { term: 'admin', label: 'Admin Users' },
    { term: 'iPhone', label: 'iPhone Devices' },
    { term: 'Kigali', label: 'Kigali Locations' },
    { term: 'geofence', label: 'Geofence Alerts' },
    { term: 'assignment', label: 'Device Assignments' }
  ];

  return (
    <div className="min-h-screen bg-gray-950">
      <DashboardHeader
        title="Global Search"
        subtitle="Search across users, devices, alerts, and locations"
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      <main className="p-4 sm:p-6 lg:p-8 mt-16 lg:mt-0">
        <div className="max-w-7xl mx-auto">
          {/* Welcome Section */}
          <div className="mb-8">
            <div className="bg-gradient-to-r from-red-900/20 via-red-800/10 to-pink-900/20 backdrop-blur-sm rounded-2xl border border-red-900/30 p-6 shadow-xl shadow-black/20">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h1 className="text-3xl font-bold text-white mb-2">
                    <span className="bg-gradient-to-r from-red-400 to-pink-400 bg-clip-text text-transparent">
                      Global Search
                    </span>
                  </h1>
                  <p className="text-gray-300 max-w-2xl">
                    Search across all entities: users, devices, alerts, locations, and assignments. 
                    Results update in real-time as you type.
                  </p>
                </div>
                <div className="mt-4 lg:mt-0 flex items-center space-x-3">
                  <div className="px-4 py-2 bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-xl">
                    <span className="text-sm text-red-300">Real-time Results</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Search Container */}
          <div ref={searchContainerRef} className="relative mb-8">
            <div className="relative">
              <div className="relative group">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="Search for anything - names, emails, IMEI, model, alert messages..."
                  className="w-full px-6 py-4 bg-gray-800/50 border border-gray-700/50 rounded-2xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent text-lg transition-all duration-300 group-hover:border-red-700/50"
                />
                <div className="absolute right-4 top-1/2 transform -translate-y-1/2 flex items-center space-x-2">
                  {loading ? (
                    <div className="animate-spin h-5 w-5 border-2 border-red-500 border-t-transparent rounded-full"></div>
                  ) : searchTerm ? (
                    <button
                      onClick={handleClearSearch}
                      className="text-gray-500 hover:text-white p-1 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  ) : (
                    <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  )}
                </div>
              </div>

              {/* Search Suggestions */}
              {showSuggestions && (suggestions.length > 0 || searchTerm.length >= 2) && (
                <div 
                  ref={suggestionsRef}
                  className="absolute z-50 w-full mt-2 bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl max-h-60 overflow-y-auto backdrop-blur-sm"
                >
                  {/* Recent Searches/Suggestions */}
                  {suggestions.map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => handleSuggestionClick(suggestion)}
                      className="w-full px-4 py-3 text-left text-gray-300 hover:bg-gray-700 hover:text-white transition-colors flex items-center space-x-3 border-b border-gray-700/50 last:border-0"
                    >
                      <div className="w-8 h-8 bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-lg flex items-center justify-center">
                        <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                      <div className="flex-1">
                        <span className="font-medium">{suggestion}</span>
                      </div>
                    </button>
                  ))}
                  
                  {/* Quick Search Examples */}
                  <div className="border-t border-gray-700/50 pt-3">
                    <div className="px-4 py-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                      Try searching for
                    </div>
                    {sampleSearches.map((sample, index) => (
                      <button
                        key={index}
                        onClick={() => handleSuggestionClick(sample.term)}
                        className="w-full px-4 py-2 text-left text-gray-400 hover:text-white transition-colors flex items-center space-x-3"
                      >
                        <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <span className="text-sm">{sample.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Search Tips */}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-gray-500">
              <span className="flex items-center space-x-1">
                <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                </svg>
                <span>Results update as you type</span>
              </span>
              <span className="mx-2">•</span>
              <span className="flex items-center space-x-1">
                <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
                </svg>
                <span>Minimum 2 characters</span>
              </span>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mb-6 bg-gradient-to-r from-red-900/30 to-pink-900/30 border border-red-700/50 rounded-2xl p-4 backdrop-blur-sm">
              <div className="flex items-center space-x-3">
                <div className="w-6 h-6 bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                  </svg>
                </div>
                <p className="text-red-300">{error}</p>
              </div>
            </div>
          )}

          {/* Search Results */}
          {searchResults && (
            <div className="space-y-8">
              {/* Summary Stats */}
              <div className="bg-gray-800/50 backdrop-blur-xl rounded-2xl border border-gray-700/50 p-6 shadow-lg">
                <h2 className="text-xl font-semibold text-white mb-6">Search Results</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <div className="bg-gradient-to-br from-red-900/20 to-pink-900/20 rounded-xl p-4 border border-red-700/30 transition-all hover:scale-[1.02]">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-400 text-sm">Total Results</p>
                        <p className="text-3xl font-bold text-white mt-2">
                          {searchResults.summary?.total || 0}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-gradient-to-r from-red-500/20 to-pink-500/20 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-green-900/20 to-emerald-900/20 rounded-xl p-4 border border-green-700/30 transition-all hover:scale-[1.02]">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-400 text-sm">Users Found</p>
                        <p className="text-3xl font-bold text-white mt-2">
                          {searchResults.summary?.users || 0}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-gradient-to-r from-green-500/20 to-emerald-500/20 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-purple-900/20 to-violet-900/20 rounded-xl p-4 border border-purple-700/30 transition-all hover:scale-[1.02]">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-400 text-sm">Devices Found</p>
                        <p className="text-3xl font-bold text-white mt-2">
                          {searchResults.summary?.devices || 0}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-gradient-to-r from-purple-500/20 to-violet-500/20 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-yellow-900/20 to-amber-900/20 rounded-xl p-4 border border-yellow-700/30 transition-all hover:scale-[1.02]">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-400 text-sm">Alerts Found</p>
                        <p className="text-3xl font-bold text-white mt-2">
                          {searchResults.summary?.alerts || 0}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-gradient-to-r from-yellow-500/20 to-amber-500/20 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.998-.833-2.732 0L4.342 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-blue-900/20 to-cyan-900/20 rounded-xl p-4 border border-blue-700/30 transition-all hover:scale-[1.02]">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-400 text-sm">Locations Found</p>
                        <p className="text-3xl font-bold text-white mt-2">
                          {searchResults.summary?.locations || 0}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gradient-to-br from-cyan-900/20 to-teal-900/20 rounded-xl p-4 border border-cyan-700/30 transition-all hover:scale-[1.02]">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-400 text-sm">Assignments Found</p>
                        <p className="text-3xl font-bold text-white mt-2">
                          {searchResults.summary?.assignments || 0}
                        </p>
                      </div>
                      <div className="w-10 h-10 bg-gradient-to-r from-cyan-500/20 to-teal-500/20 rounded-lg flex items-center justify-center">
                        <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Results Tabs */}
              <div className="bg-gray-800/50 backdrop-blur-xl rounded-2xl border border-gray-700/50 overflow-hidden shadow-lg">
                <div className="border-b border-gray-700/50">
                  <nav className="flex overflow-x-auto">
                    <button
                      onClick={() => setActiveTab('all')}
                      className={`px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${
                        activeTab === 'all'
                          ? 'border-red-500 text-red-400'
                          : 'border-transparent text-gray-400 hover:text-gray-300'
                      }`}
                    >
                      All Results
                      <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-gray-700/50">
                        {tabCounts.all}
                      </span>
                    </button>
                    
                    {tabCounts.users > 0 && (
                      <button
                        onClick={() => setActiveTab('users')}
                        className={`px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${
                          activeTab === 'users'
                            ? 'border-green-500 text-green-400'
                            : 'border-transparent text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Users
                        <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-green-500/20 text-green-400">
                          {tabCounts.users}
                        </span>
                      </button>
                    )}
                    
                    {tabCounts.devices > 0 && (
                      <button
                        onClick={() => setActiveTab('devices')}
                        className={`px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${
                          activeTab === 'devices'
                            ? 'border-purple-500 text-purple-400'
                            : 'border-transparent text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Devices
                        <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-purple-500/20 text-purple-400">
                          {tabCounts.devices}
                        </span>
                      </button>
                    )}
                    
                    {tabCounts.alerts > 0 && (
                      <button
                        onClick={() => setActiveTab('alerts')}
                        className={`px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${
                          activeTab === 'alerts'
                            ? 'border-yellow-500 text-yellow-400'
                            : 'border-transparent text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Alerts
                        <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-yellow-500/20 text-yellow-400">
                          {tabCounts.alerts}
                        </span>
                      </button>
                    )}
                    
                    {tabCounts.locations > 0 && (
                      <button
                        onClick={() => setActiveTab('locations')}
                        className={`px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${
                          activeTab === 'locations'
                            ? 'border-blue-500 text-blue-400'
                            : 'border-transparent text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Locations
                        <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-blue-500/20 text-blue-400">
                          {tabCounts.locations}
                        </span>
                      </button>
                    )}
                    
                    {tabCounts.assignments > 0 && (
                      <button
                        onClick={() => setActiveTab('assignments')}
                        className={`px-6 py-4 font-medium text-sm whitespace-nowrap border-b-2 transition-colors ${
                          activeTab === 'assignments'
                            ? 'border-cyan-500 text-cyan-400'
                            : 'border-transparent text-gray-400 hover:text-gray-300'
                        }`}
                      >
                        Assignments
                        <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-cyan-500/20 text-cyan-400">
                          {tabCounts.assignments}
                        </span>
                      </button>
                    )}
                  </nav>
                </div>

                {/* Results Content */}
                <div className="p-6">
                  {/* All Results View */}
                  {activeTab === 'all' && (
                    <div className="space-y-6">
                      {/* Users Section */}
                      {searchResults.users?.content?.length > 0 && (
                        <div>
                          <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                            <div className="w-8 h-8 bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-700/30 rounded-lg flex items-center justify-center mr-3">
                              <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                              </svg>
                            </div>
                            Users ({searchResults.users.content.length})
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {searchResults.users.content.slice(0, 3).map((user) => (
                              <div
                                key={user.userId}
                                onClick={() => handleItemClick('user', user)}
                                className="bg-gray-700/30 hover:bg-gray-700/50 border border-gray-600/30 rounded-xl p-4 cursor-pointer transition-all hover:border-green-500/30 group hover:scale-[1.02]"
                              >
                                <div className="flex items-center space-x-3">
                                  <div className="w-12 h-12 bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-700/30 rounded-xl flex items-center justify-center group-hover:border-green-500/50">
                                    <span className="text-green-400 font-semibold text-lg">
                                      {user.fullName?.charAt(0) || user.email?.charAt(0) || 'U'}
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <h4 className="font-medium text-white truncate">{user.fullName || 'No Name'}</h4>
                                    <p className="text-sm text-gray-400 truncate">{user.email}</p>
                                    <div className="flex items-center mt-1 space-x-2">
                                      <span className="text-xs px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded">
                                        {user.role || 'USER'}
                                      </span>
                                      <span className={`text-xs px-2 py-0.5 ${user.active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'} rounded`}>
                                        {user.active ? 'Active' : 'Inactive'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Devices Section */}
                      {searchResults.devices?.content?.length > 0 && (
                        <div>
                          <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                            <div className="w-8 h-8 bg-gradient-to-r from-purple-600/20 to-violet-600/20 border border-purple-700/30 rounded-lg flex items-center justify-center mr-3">
                              <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                              </svg>
                            </div>
                            Devices ({searchResults.devices.content.length})
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {searchResults.devices.content.slice(0, 3).map((device) => (
                              <div
                                key={device.deviceId}
                                onClick={() => handleItemClick('device', device)}
                                className="bg-gray-700/30 hover:bg-gray-700/50 border border-gray-600/30 rounded-xl p-4 cursor-pointer transition-all hover:border-purple-500/30 group hover:scale-[1.02]"
                              >
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex items-center space-x-3">
                                    <div className="w-10 h-10 bg-gradient-to-r from-purple-600/20 to-violet-600/20 border border-purple-700/30 rounded-lg flex items-center justify-center group-hover:border-purple-500/50">
                                      <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                                      </svg>
                                    </div>
                                    <div>
                                      <h4 className="font-medium text-white">{device.deviceName || device.model || 'Unnamed Device'}</h4>
                                      <p className="text-sm text-gray-400">{device.model}</p>
                                    </div>
                                  </div>
                                  <div className={`w-2 h-2 rounded-full ${getDeviceStatus(device.lastReportedAt) === 'online' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                                </div>
                                
                                <div className="space-y-2">
                                  <div>
                                    <p className="text-xs text-gray-400">IMEI</p>
                                    <p className="text-sm text-gray-300 font-mono">{device.imei}</p>
                                  </div>
                                  
                                  <div>
                                    <p className="text-xs text-gray-400">Type</p>
                                    <span className="text-xs px-2 py-0.5 bg-gray-600/50 text-gray-300 rounded">
                                      {device.deviceType || 'MOBILE'}
                                    </span>
                                  </div>
                                </div>
                                
                                <div className="flex space-x-2 mt-4">
                                  <button
                                    onClick={(e) => handleTrackDevice(device.deviceId, e)}
                                    className="flex-1 py-2 bg-gradient-to-r from-blue-600/10 to-blue-700/10 hover:from-blue-600/20 hover:to-blue-700/20 text-blue-400 rounded-lg transition-all border border-blue-700/30 text-sm flex items-center justify-center space-x-1"
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                                    </svg>
                                    <span>Track</span>
                                  </button>
                                  <button
                                    onClick={(e) => handleEditDevice(device.deviceId, e)}
                                    className="flex-1 py-2 bg-gradient-to-r from-yellow-600/10 to-yellow-700/10 hover:from-yellow-600/20 hover:to-yellow-700/20 text-yellow-400 rounded-lg transition-all border border-yellow-700/30 text-sm flex items-center justify-center space-x-1"
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                                    </svg>
                                    <span>Edit</span>
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Alerts Section */}
                      {searchResults.alerts?.content?.length > 0 && (
                        <div>
                          <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                            <div className="w-8 h-8 bg-gradient-to-r from-yellow-600/20 to-amber-600/20 border border-yellow-700/30 rounded-lg flex items-center justify-center mr-3">
                              <svg className="w-4 h-4 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.998-.833-2.732 0L4.342 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                              </svg>
                            </div>
                            Alerts ({searchResults.alerts.content.length})
                          </h3>
                          <div className="space-y-3">
                            {searchResults.alerts.content.slice(0, 3).map((alert) => (
                              <div
                                key={alert.id}
                                onClick={() => handleItemClick('alert', alert)}
                                className="bg-gradient-to-r from-yellow-900/20 to-amber-900/20 hover:from-yellow-900/30 hover:to-amber-900/30 border border-yellow-700/30 rounded-xl p-4 cursor-pointer transition-all hover:scale-[1.01]"
                              >
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <h4 className="font-medium text-white">{alert.message}</h4>
                                    <div className="flex items-center space-x-3 mt-2">
                                      <span className={`px-2 py-0.5 text-xs rounded border ${getAlertStatusColor(alert)}`}>
                                        {alert.alertType?.replace('_', ' ') || 'Alert'}
                                      </span>
                                      <span className="text-xs text-gray-400">
                                        {formatDate(alert.createdAt)}
                                      </span>
                                      <span className={`text-xs px-2 py-0.5 rounded ${alert.resolved ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                                        {alert.resolved ? 'Resolved' : 'Active'}
                                      </span>
                                    </div>
                                  </div>
                                  {alert.device && (
                                    <div className="text-right">
                                      <p className="text-sm text-gray-400">Device</p>
                                      <p className="text-sm text-white">{alert.device.model}</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Show More Button if there are more results */}
                      {(tabCounts.users > 3 || tabCounts.devices > 3 || tabCounts.alerts > 3) && (
                        <div className="pt-6 border-t border-gray-700/50">
                          <button
                            onClick={() => setActiveTab(tabCounts.users > 3 ? 'users' : tabCounts.devices > 3 ? 'devices' : 'alerts')}
                            className="px-6 py-3 bg-gradient-to-r from-gray-700/50 to-gray-800/50 hover:from-gray-700 hover:to-gray-800 text-gray-300 rounded-xl transition-all border border-gray-600/50 flex items-center space-x-2 mx-auto"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                            </svg>
                            <span>View More Results</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Users Tab */}
                  {activeTab === 'users' && searchResults.users?.content?.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {searchResults.users.content.map((user) => (
                        <div
                          key={user.userId}
                          onClick={() => handleItemClick('user', user)}
                          className="bg-gray-700/30 hover:bg-gray-700/50 border border-gray-600/30 rounded-xl p-4 cursor-pointer transition-all hover:border-green-500/30 group hover:scale-[1.02]"
                        >
                          <div className="flex items-center space-x-3">
                            <div className="w-12 h-12 bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-700/30 rounded-xl flex items-center justify-center group-hover:border-green-500/50">
                              <span className="text-green-400 font-semibold text-lg">
                                {user.fullName?.charAt(0) || user.email?.charAt(0) || 'U'}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-white truncate">{user.fullName || 'No Name'}</h4>
                              <p className="text-sm text-gray-400 truncate">{user.email}</p>
                              <div className="flex items-center mt-1 space-x-2">
                                <span className="text-xs px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded">
                                  {user.role || 'USER'}
                                </span>
                                <span className={`text-xs px-2 py-0.5 ${user.active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'} rounded`}>
                                  {user.active ? 'Active' : 'Inactive'}
                                </span>
                                {user.locationAssigned && (
                                  <span className="text-xs px-2 py-0.5 bg-yellow-500/20 text-yellow-400 rounded">
                                    Location Assigned
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {user.assignedLocation && (
                            <div className="mt-3 pt-3 border-t border-gray-600/30">
                              <p className="text-xs text-gray-400">Location</p>
                              <p className="text-sm text-gray-300">{user.assignedLocation.name}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Devices Tab */}
                  {activeTab === 'devices' && searchResults.devices?.content?.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {searchResults.devices.content.map((device) => (
                        <div
                          key={device.deviceId}
                          onClick={() => handleItemClick('device', device)}
                          className="bg-gray-700/30 hover:bg-gray-700/50 border border-gray-600/30 rounded-xl p-4 transition-all hover:border-purple-500/30 group hover:scale-[1.02]"
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-gradient-to-r from-purple-600/20 to-violet-600/20 border border-purple-700/30 rounded-lg flex items-center justify-center group-hover:border-purple-500/50">
                                <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                                </svg>
                              </div>
                              <div>
                                <h4 className="font-medium text-white">{device.deviceName || device.model || 'Unnamed Device'}</h4>
                                <p className="text-sm text-gray-400">{device.model}</p>
                              </div>
                            </div>
                            <div className={`w-2 h-2 rounded-full ${getDeviceStatus(device.lastReportedAt) === 'online' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                          </div>
                          
                          <div className="space-y-2 mb-4">
                            <div>
                              <p className="text-xs text-gray-400">IMEI</p>
                              <p className="text-sm text-gray-300 font-mono">{device.imei}</p>
                            </div>
                            
                            <div className="flex items-center space-x-2">
                              <div>
                                <p className="text-xs text-gray-400">Type</p>
                                <span className="text-xs px-2 py-0.5 bg-gray-600/50 text-gray-300 rounded">
                                  {device.deviceType || 'MOBILE'}
                                </span>
                              </div>
                              
                              {device.user && (
                                <div>
                                  <p className="text-xs text-gray-400">Owner</p>
                                  <span className="text-xs px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded">
                                    {device.user.email?.split('@')[0]}
                                  </span>
                                </div>
                              )}
                            </div>
                            
                            <div>
                              <p className="text-xs text-gray-400">Last Seen</p>
                              <p className="text-xs text-gray-300">
                                {device.lastReportedAt ? formatDate(device.lastReportedAt) : 'Never'}
                              </p>
                            </div>
                          </div>
                          
                          <div className="flex space-x-2">
                            <button
                              onClick={(e) => handleTrackDevice(device.deviceId, e)}
                              className="flex-1 py-2 bg-gradient-to-r from-blue-600/10 to-blue-700/10 hover:from-blue-600/20 hover:to-blue-700/20 text-blue-400 rounded-lg transition-all border border-blue-700/30 text-sm flex items-center justify-center space-x-1"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                              </svg>
                              <span>Track</span>
                            </button>
                            <button
                              onClick={(e) => handleEditDevice(device.deviceId, e)}
                              className="flex-1 py-2 bg-gradient-to-r from-yellow-600/10 to-yellow-700/10 hover:from-yellow-600/20 hover:to-yellow-700/20 text-yellow-400 rounded-lg transition-all border border-yellow-700/30 text-sm flex items-center justify-center space-x-1"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                              </svg>
                              <span>Edit</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Alerts Tab */}
                  {activeTab === 'alerts' && searchResults.alerts?.content?.length > 0 && (
                    <div className="space-y-3">
                      {searchResults.alerts.content.map((alert) => (
                        <div
                          key={alert.id}
                          onClick={() => handleItemClick('alert', alert)}
                          className="bg-gradient-to-r from-yellow-900/20 to-amber-900/20 hover:from-yellow-900/30 hover:to-amber-900/30 border border-yellow-700/30 rounded-xl p-4 cursor-pointer transition-all hover:scale-[1.01]"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h4 className="font-medium text-white mb-2">{alert.message}</h4>
                              
                              <div className="flex items-center space-x-3 mb-3">
                                <span className={`px-2 py-0.5 text-xs rounded border ${getAlertStatusColor(alert)}`}>
                                  {alert.alertType?.replace('_', ' ') || 'Alert'}
                                </span>
                                <span className="text-xs text-gray-400">
                                  {formatDate(alert.createdAt)}
                                </span>
                                <span className={`text-xs px-2 py-0.5 rounded ${alert.resolved ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
                                  {alert.resolved ? 'Resolved' : 'Active'}
                                </span>
                              </div>
                              
                              {alert.latitude && alert.longitude && (
                                <div className="text-xs text-gray-400">
                                  Location: {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                                </div>
                              )}
                            </div>
                            
                            {alert.device && (
                              <div className="text-right">
                                <p className="text-sm text-gray-400">Device</p>
                                <p className="text-sm text-white">{alert.device.model}</p>
                                <p className="text-xs text-gray-400">{alert.device.imei}</p>
                              </div>
                            )}
                          </div>
                          
                          <div className="mt-4 flex space-x-2">
                            <button className="px-3 py-1 text-xs bg-gray-700/50 text-gray-300 rounded-lg border border-gray-600/50 hover:bg-gray-600/50 transition-all">
                              View Details
                            </button>
                            {!alert.resolved && (
                              <button className="px-3 py-1 text-xs bg-green-600/20 text-green-400 rounded-lg border border-green-700/30 hover:bg-green-600/30 transition-all">
                                Mark Resolved
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Locations Tab */}
                  {activeTab === 'locations' && searchResults.locations?.content?.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {searchResults.locations.content.map((location) => (
                        <div
                          key={location.locationId}
                          onClick={() => handleItemClick('location', location)}
                          className="bg-gray-700/30 hover:bg-gray-700/50 border border-gray-600/30 rounded-xl p-4 cursor-pointer transition-all hover:border-blue-500/30 group hover:scale-[1.02]"
                        >
                          <div className="flex items-center space-x-3 mb-3">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                              location.type === 'PROVINCE' ? 'bg-gradient-to-r from-purple-600/20 to-violet-600/20 border border-purple-700/30' :
                              location.type === 'DISTRICT' ? 'bg-gradient-to-r from-blue-600/20 to-cyan-600/20 border border-blue-700/30' :
                              location.type === 'SECTOR' ? 'bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-700/30' :
                              location.type === 'CELL' ? 'bg-gradient-to-r from-yellow-600/20 to-amber-600/20 border border-yellow-700/30' :
                              'bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30'
                            }`}>
                              <svg className={`w-5 h-5 ${
                                location.type === 'PROVINCE' ? 'text-purple-400' :
                                location.type === 'DISTRICT' ? 'text-blue-400' :
                                location.type === 'SECTOR' ? 'text-green-400' :
                                location.type === 'CELL' ? 'text-yellow-400' :
                                'text-red-400'
                              }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                              </svg>
                            </div>
                            <div>
                              <h4 className="font-medium text-white">{location.name}</h4>
                              <span className={`text-xs px-2 py-0.5 rounded ${
                                location.type === 'PROVINCE' ? 'bg-purple-500/20 text-purple-400' :
                                location.type === 'DISTRICT' ? 'bg-blue-500/20 text-blue-400' :
                                location.type === 'SECTOR' ? 'bg-green-500/20 text-green-400' :
                                location.type === 'CELL' ? 'bg-yellow-500/20 text-yellow-400' :
                                'bg-red-500/20 text-red-400'
                              }`}>
                                {location.type}
                              </span>
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            {location.parent && (
                              <div>
                                <p className="text-xs text-gray-400">Parent</p>
                                <p className="text-sm text-gray-300">{location.parent.name}</p>
                              </div>
                            )}
                            
                            {location.centerLatitude && location.centerLongitude && (
                              <div>
                                <p className="text-xs text-gray-400">Coordinates</p>
                                <p className="text-sm text-gray-300 font-mono">
                                  {location.centerLatitude.toFixed(4)}, {location.centerLongitude.toFixed(4)}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Pagination for Global Search */}
                  {searchResults.summary?.total > 0 && totalPages > 1 && (
                    <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-700/50">
                      <div className="text-sm text-gray-400">
                        Showing page {page + 1} of {totalPages} • {totalElements} total results
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => performRealTimeSearch(searchTerm, Math.max(0, page - 1))}
                          disabled={page === 0}
                          className="px-4 py-2 bg-gray-700/50 hover:bg-gray-600/50 disabled:opacity-50 disabled:cursor-not-allowed text-gray-300 rounded-lg transition-all border border-gray-600/50 flex items-center space-x-2"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7"></path>
                          </svg>
                          <span>Previous</span>
                        </button>
                        <button
                          onClick={() => performRealTimeSearch(searchTerm, Math.min(totalPages - 1, page + 1))}
                          disabled={page >= totalPages - 1}
                          className="px-4 py-2 bg-gray-700/50 hover:bg-gray-600/50 disabled:opacity-50 disabled:cursor-not-allowed text-gray-300 rounded-lg transition-all border border-gray-600/50 flex items-center space-x-2"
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
              </div>
            </div>
          )}

          {/* Empty State */}
          {!searchResults && !loading && searchTerm.length >= 2 && (
            <div className="text-center py-16">
              <div className="w-24 h-24 mx-auto mb-6 opacity-30">
                <div className="w-full h-full bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-2xl flex items-center justify-center">
                  <svg className="w-12 h-12 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z M8 16l2.879-2.879m0 0a3 3 0 104.243-4.242 3 3 0 00-4.243 4.242z"></path>
                  </svg>
                </div>
              </div>
              <h3 className="text-xl font-semibold text-gray-300 mb-3">No Results Found</h3>
              <p className="text-gray-500 max-w-md mx-auto mb-6">
                No results found for "{searchTerm}". Try a different search term or check your spelling.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={handleClearSearch}
                  className="px-4 py-2 bg-gradient-to-r from-red-600/10 to-pink-600/10 hover:from-red-600/20 hover:to-pink-600/20 text-red-400 rounded-lg transition-all border border-red-700/30"
                >
                  Clear Search
                </button>
              </div>
            </div>
          )}

          {/* Initial State */}
          {!searchTerm && !loading && !searchResults && (
            <div className="text-center py-16">
              <div className="w-24 h-24 mx-auto mb-6">
                <div className="w-full h-full bg-gradient-to-r from-red-600/20 to-pink-600/20 border border-red-700/30 rounded-2xl flex items-center justify-center">
                  <svg className="w-12 h-12 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                  </svg>
                </div>
              </div>
              <h3 className="text-2xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent mb-4">Start Searching</h3>
              <p className="text-gray-400 max-w-lg mx-auto mb-8">
                Enter a search term above to find users, devices, alerts, locations, and assignments across the system. 
                Results will appear in real-time as you type.
              </p>
              
              {/* Quick Search Examples */}
              <div className="max-w-2xl mx-auto">
                <h4 className="text-lg font-semibold text-gray-300 mb-4">Try searching for:</h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {sampleSearches.map((sample, index) => (
                    <button
                      key={index}
                      onClick={() => setSearchTerm(sample.term)}
                      className="px-4 py-3 bg-gradient-to-r from-gray-800/40 to-gray-900/40 hover:from-gray-800/60 hover:to-gray-900/60 border border-gray-700/30 rounded-xl text-gray-300 hover:text-white transition-all group"
                    >
                      <div className="flex items-center justify-center space-x-2">
                        <svg className="w-4 h-4 text-gray-500 group-hover:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                        </svg>
                        <span className="text-sm">{sample.label}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Search Tips */}
              <div className="max-w-2xl mx-auto mt-12 pt-8 border-t border-gray-800">
                <h4 className="text-lg font-semibold text-gray-300 mb-4">Search Tips</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-gradient-to-r from-gray-800/30 to-gray-900/30 p-4 rounded-xl border border-gray-700/30">
                    <div className="w-10 h-10 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 border border-blue-700/30 rounded-lg flex items-center justify-center mb-3">
                      <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                      </svg>
                    </div>
                    <h5 className="font-medium text-white mb-2">Instant Results</h5>
                    <p className="text-sm text-gray-400">Results update in real-time as you type</p>
                  </div>
                  <div className="bg-gradient-to-r from-gray-800/30 to-gray-900/30 p-4 rounded-xl border border-gray-700/30">
                    <div className="w-10 h-10 bg-gradient-to-r from-green-600/20 to-emerald-600/20 border border-green-700/30 rounded-lg flex items-center justify-center mb-3">
                      <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
                      </svg>
                    </div>
                    <h5 className="font-medium text-white mb-2">Filter by Type</h5>
                    <p className="text-sm text-gray-400">Use tabs to filter results by category</p>
                  </div>
                  <div className="bg-gradient-to-r from-gray-800/30 to-gray-900/30 p-4 rounded-xl border border-gray-700/30">
                    <div className="w-10 h-10 bg-gradient-to-r from-purple-600/20 to-violet-600/20 border border-purple-700/30 rounded-lg flex items-center justify-center mb-3">
                      <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path>
                      </svg>
                    </div>
                    <h5 className="font-medium text-white mb-2">Quick Actions</h5>
                    <p className="text-sm text-gray-400">Click any result to view details or take action</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Search;