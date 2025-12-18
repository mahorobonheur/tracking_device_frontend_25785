// src/pages/Locations.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import DashboardHeader from '../components/DashboardHeader';

const Locations = () => {
  const { user, fetchUser } = useAuth();
  const [locations, setLocations] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [cells, setCells] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [children, setChildren] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [locationData, setLocationData] = useState({
    name: '',
    type: 'VILLAGE',
    centerLatitude: '',
    centerLongitude: '',
    parentId: ''
  });

  const fetchLocations = async (pageNum = 0) => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:8080/api/locations?page=${pageNum}&size=10`, {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        setLocations(data.content || []);
        setTotalPages(data.totalPages || 0);
      }
    } catch (err) {
      setError('Failed to fetch locations');
      console.error('Error fetching locations:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHierarchy = async () => {
    try {
      // Fetch all locations for the dropdowns
      const response = await fetch('http://localhost:8080/api/locations?page=0&size=1000', {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        const allLocs = data.content || [];
        
        // Filter by type
        setProvinces(allLocs.filter(loc => loc.type === 'PROVINCE'));
        setDistricts(allLocs.filter(loc => loc.type === 'DISTRICT'));
        setSectors(allLocs.filter(loc => loc.type === 'SECTOR'));
        setCells(allLocs.filter(loc => loc.type === 'CELL'));
      }
    } catch (err) {
      console.error('Error fetching location hierarchy:', err);
    }
  };

  const fetchChildren = async (locationId) => {
    setLoadingChildren(true);
    try {
      const response = await fetch(`http://localhost:8080/api/locations/${locationId}/children`, {
        credentials: 'include',
      });
      
      if (response.ok) {
        const data = await response.json();
        setChildren(data || []);
        setSelectedLocation(locationId);
      }
    } catch (err) {
      console.error('Error fetching children:', err);
    } finally {
      setLoadingChildren(false);
    }
  };

  useEffect(() => {
    fetchLocations(page);
    fetchHierarchy();
  }, [page]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchLocations(page);
      await fetchHierarchy();
      await fetchUser();
    } catch (err) {
      console.error('Failed to refresh:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSaveLocation = async () => {
    if (!locationData.name.trim()) {
      setError('Location name is required');
      return;
    }

    try {
      let url = 'http://localhost:8080/api/locations';
      let method = 'POST';
      
      if (modalMode === 'edit' && selectedLocation) {
        url = `http://localhost:8080/api/locations/${selectedLocation}`;
        method = 'PUT';
      } else if (locationData.parentId) {
        url += `?parentId=${locationData.parentId}`;
      }
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          ...locationData,
          centerLatitude: locationData.centerLatitude ? parseFloat(locationData.centerLatitude) : null,
          centerLongitude: locationData.centerLongitude ? parseFloat(locationData.centerLongitude) : null
        })
      });

      if (response.ok) {
        setShowModal(false);
        resetLocationData();
        setError('');
        fetchLocations(page);
        fetchHierarchy();
      } else {
        const error = await response.text();
        setError(error || 'Failed to save location');
      }
    } catch (err) {
      setError('Failed to save location');
    }
  };

  const handleDeleteLocation = async (locationId) => {
    if (!window.confirm('Are you sure you want to delete this location? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:8080/api/locations/${locationId}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (response.ok) {
        fetchLocations(page);
        fetchHierarchy();
        if (selectedLocation === locationId) {
          setSelectedLocation(null);
          setChildren([]);
        }
        setError('');
      } else {
        const error = await response.text();
        setError(error || 'Failed to delete location');
      }
    } catch (err) {
      setError('Failed to delete location');
    }
  };

  const openAddModal = () => {
    setModalMode('add');
    resetLocationData();
    setShowModal(true);
  };

  const openEditModal = (location) => {
    setModalMode('edit');
    setSelectedLocation(location.locationId);
    setLocationData({
      name: location.name,
      type: location.type,
      centerLatitude: location.centerLatitude || '',
      centerLongitude: location.centerLongitude || '',
      parentId: location.parent?.locationId || ''
    });
    setShowModal(true);
  };

  const resetLocationData = () => {
    setLocationData({
      name: '',
      type: 'VILLAGE',
      centerLatitude: '',
      centerLongitude: '',
      parentId: ''
    });
  };

  const getLocationTypeColor = (type) => {
    switch(type) {
      case 'PROVINCE': return 'from-purple-600/20 to-violet-600/20 text-purple-400 border-purple-700/30';
      case 'DISTRICT': return 'from-blue-600/20 to-cyan-600/20 text-blue-400 border-blue-700/30';
      case 'SECTOR': return 'from-green-600/20 to-emerald-600/20 text-green-400 border-green-700/30';
      case 'CELL': return 'from-yellow-600/20 to-amber-600/20 text-yellow-400 border-yellow-700/30';
      case 'VILLAGE': return 'from-red-600/20 to-pink-600/20 text-red-400 border-red-700/30';
      default: return 'from-gray-600/20 to-gray-700/20 text-gray-400 border-gray-700/30';
    }
  };

  const getLocationTypeIcon = (type) => {
    switch(type) {
      case 'PROVINCE': return 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6';
      case 'DISTRICT': return 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4';
      case 'SECTOR': return 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7';
      case 'CELL': return 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z';
      case 'VILLAGE': return 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z';
      default: return 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z';
    }
  };

  // Hierarchical selection logic
  const getParentOptions = () => {
    switch (locationData.type) {
      case 'PROVINCE':
        return []; // No parent for province
      case 'DISTRICT':
        return provinces; // District under province
      case 'SECTOR':
        return districts; // Sector under district
      case 'CELL':
        return sectors; // Cell under sector
      case 'VILLAGE':
        return cells; // Village under cell
      default:
        return [];
    }
  };

  const handleTypeChange = (type) => {
    setLocationData({
      ...locationData,
      type,
      parentId: '' // Reset parent when type changes
    });
  };

  const getLocationStats = () => {
    return {
      total: locations.length,
      provinces: locations.filter(l => l.type === 'PROVINCE').length,
      districts: locations.filter(l => l.type === 'DISTRICT').length,
      sectors: locations.filter(l => l.type === 'SECTOR').length,
      cells: locations.filter(l => l.type === 'CELL').length,
      villages: locations.filter(l => l.type === 'VILLAGE').length
    };
  };

  if (loading && locations.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-red-500 border-t-transparent mb-6"></div>
          <h2 className="text-2xl font-bold text-white mb-2">Loading Locations</h2>
          <p className="text-gray-300">Initializing location management...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <DashboardHeader
        title="Location Management"
        subtitle="Manage geographical locations hierarchy"
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
      />

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 mt-16 lg:mt-0">
        <div className="max-w-7xl mx-auto">
          {/* Header Section */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white">Location Management</h1>
              <p className="text-gray-400">Manage geographical locations hierarchy</p>
            </div>

            <button
              onClick={openAddModal}
              className="px-5 py-3 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-xl font-medium transition-all flex items-center space-x-2 shadow-lg shadow-red-900/30 hover:shadow-xl hover:shadow-red-900/40 whitespace-nowrap"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
              </svg>
              <span>Add Location</span>
            </button>
          </div>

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

          {/* Location Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
            <div className="bg-gradient-to-r from-purple-900/20 to-violet-900/20 backdrop-blur-sm rounded-xl border border-purple-900/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">Provinces</p>
                  <p className="text-2xl font-bold text-white">{getLocationStats().provinces}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-r from-purple-600/20 to-violet-600/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getLocationTypeIcon('PROVINCE')}></path>
                  </svg>
                </div>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-blue-900/20 to-cyan-900/20 backdrop-blur-sm rounded-xl border border-blue-900/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">Districts</p>
                  <p className="text-2xl font-bold text-white">{getLocationStats().districts}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-r from-blue-600/20 to-cyan-600/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getLocationTypeIcon('DISTRICT')}></path>
                  </svg>
                </div>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-green-900/20 to-emerald-900/20 backdrop-blur-sm rounded-xl border border-green-900/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">Sectors</p>
                  <p className="text-2xl font-bold text-white">{getLocationStats().sectors}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-r from-green-600/20 to-emerald-600/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getLocationTypeIcon('SECTOR')}></path>
                  </svg>
                </div>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-yellow-900/20 to-amber-900/20 backdrop-blur-sm rounded-xl border border-yellow-900/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">Cells</p>
                  <p className="text-2xl font-bold text-white">{getLocationStats().cells}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-r from-yellow-600/20 to-amber-600/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getLocationTypeIcon('CELL')}></path>
                  </svg>
                </div>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-red-900/20 to-pink-900/20 backdrop-blur-sm rounded-xl border border-red-900/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">Villages</p>
                  <p className="text-2xl font-bold text-white">{getLocationStats().villages}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-r from-red-600/20 to-pink-600/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getLocationTypeIcon('VILLAGE')}></path>
                  </svg>
                </div>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-gray-900/20 to-gray-800/20 backdrop-blur-sm rounded-xl border border-gray-800/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">Total</p>
                  <p className="text-2xl font-bold text-white">{getLocationStats().total}</p>
                </div>
                <div className="w-10 h-10 bg-gradient-to-r from-gray-600/20 to-gray-700/20 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Locations Table */}
            <div className="lg:col-span-2">
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl border border-red-900/30 overflow-hidden shadow-lg">
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-white">All Locations</h2>
                      <p className="text-gray-400 text-sm mt-1">Click on a location to view its children</p>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-gray-400">
                      <span>Total:</span>
                      <span className="text-white font-medium">{locations.length}</span>
                    </div>
                  </div>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gradient-to-r from-red-900/20 to-pink-900/20">
                      <tr>
                        <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                          <div className="flex items-center space-x-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                            </svg>
                            <span>Name</span>
                          </div>
                        </th>
                        <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                          <div className="flex items-center space-x-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
                            </svg>
                            <span>Type</span>
                          </div>
                        </th>
                        <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                          <div className="flex items-center space-x-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                            </svg>
                            <span>Coordinates</span>
                          </div>
                        </th>
                        <th className="py-4 px-6 text-left text-sm font-semibold text-gray-300 border-b border-red-900/30">
                          <div className="flex items-center space-x-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                            </svg>
                            <span>Actions</span>
                          </div>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-red-900/20">
                      {locations.map((location) => (
                        <tr 
                          key={location.locationId} 
                          className={`hover:bg-gradient-to-r hover:from-red-900/5 hover:to-pink-900/5 transition-all duration-200 cursor-pointer ${selectedLocation === location.locationId ? 'bg-gradient-to-r from-red-900/10 to-pink-900/10' : ''}`}
                          onClick={() => fetchChildren(location.locationId)}
                        >
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-3">
                              <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-gradient-to-r ${getLocationTypeColor(location.type).split(' ')[0]} ${getLocationTypeColor(location.type).split(' ')[1]} border ${getLocationTypeColor(location.type).split('border-')[1]}`}>
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getLocationTypeIcon(location.type)}></path>
                                </svg>
                              </div>
                              <div>
                                <p className="font-bold text-white">{location.name}</p>
                                {location.parent && (
                                  <p className="text-xs text-gray-400">Under: {location.parent.name}</p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gradient-to-r ${getLocationTypeColor(location.type)}`}>
                              {location.type}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            {location.centerLatitude && location.centerLongitude ? (
                              <div className="font-mono text-sm text-gray-300 bg-gray-800/30 px-3 py-1.5 rounded-lg">
                                {location.centerLatitude.toFixed(6)}, {location.centerLongitude.toFixed(6)}
                              </div>
                            ) : (
                              <span className="text-gray-500 italic">Not set</span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => openEditModal(location)}
                                className="p-2 text-gray-400 hover:text-yellow-400 hover:bg-gradient-to-r hover:from-yellow-900/10 hover:to-yellow-800/10 rounded-lg transition-all border border-transparent hover:border-yellow-700/30"
                                title="Edit Location"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDeleteLocation(location.locationId)}
                                className="p-2 text-gray-400 hover:text-red-400 hover:bg-gradient-to-r hover:from-red-900/10 hover:to-red-800/10 rounded-lg transition-all border border-transparent hover:border-red-700/30"
                                title="Delete Location"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Empty State */}
                {locations.length === 0 && (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-800/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                      </svg>
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">No Locations Found</h3>
                    <p className="text-gray-400 mb-4">Start by adding your first location</p>
                    <button
                      onClick={openAddModal}
                      className="px-5 py-2.5 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 text-white rounded-lg font-medium transition-all text-sm"
                    >
                      Add First Location
                    </button>
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-6 py-4 border-t border-red-900/30 bg-gradient-to-r from-red-900/5 to-pink-900/5">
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
                )}
              </div>
            </div>

            {/* Children Panel */}
            <div className="lg:col-span-1">
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl border border-red-900/30 p-6 sticky top-6">
                <h2 className="text-xl font-bold text-white mb-6">Child Locations</h2>
                
                {selectedLocation ? (
                  <div className="space-y-4">
                    {loadingChildren ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-red-500 border-t-transparent"></div>
                      </div>
                    ) : children.length > 0 ? (
                      children.map((child) => (
                        <div key={child.locationId} className="group bg-gradient-to-br from-gray-900/50 to-gray-950/50 backdrop-blur-sm border border-red-900/20 hover:border-red-900/40 rounded-xl p-4 transition-all duration-200">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-3 mb-2">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-gradient-to-r ${getLocationTypeColor(child.type).split(' ')[0]} ${getLocationTypeColor(child.type).split(' ')[1]} border ${getLocationTypeColor(child.type).split('border-')[1]}`}>
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getLocationTypeIcon(child.type)}></path>
                                  </svg>
                                </div>
                                <div>
                                  <h3 className="font-medium text-white truncate">{child.name}</h3>
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gradient-to-r ${getLocationTypeColor(child.type)}`}>
                                    {child.type}
                                  </span>
                                </div>
                              </div>
                              {child.centerLatitude && child.centerLongitude && (
                                <p className="text-xs text-gray-400 truncate">
                                  {child.centerLatitude.toFixed(4)}, {child.centerLongitude.toFixed(4)}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8">
                        <div className="w-12 h-12 bg-gray-800/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                          <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                          </svg>
                        </div>
                        <p className="text-gray-400">No child locations</p>
                        <p className="text-gray-500 text-sm mt-1">This location has no children</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="w-12 h-12 bg-gray-800/50 rounded-xl flex items-center justify-center mx-auto mb-4">
                      <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path>
                      </svg>
                    </div>
                    <p className="text-gray-400">Select a location</p>
                    <p className="text-gray-500 text-sm mt-1">Click on a location to view its children</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Add/Edit Location Modal */}
          {showModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-gradient-to-br from-gray-900 to-gray-950 border border-red-900/30 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
                <div className="p-6 border-b border-red-900/30 bg-gradient-to-r from-red-900/10 to-pink-900/10">
                  <h2 className="text-xl font-bold text-white">
                    {modalMode === 'add' ? 'Add New Location' : 'Edit Location'}
                  </h2>
                  <p className="text-gray-400 text-sm mt-1">
                    {modalMode === 'add' ? 'Create a new location in the hierarchy' : 'Update location information'}
                  </p>
                </div>
                
                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                        </svg>
                        <span>Location Name</span>
                      </div>
                    </label>
                    <input
                      type="text"
                      value={locationData.name}
                      onChange={(e) => setLocationData({...locationData, name: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      placeholder="Enter location name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
                        </svg>
                        <span>Location Type</span>
                      </div>
                    </label>
                    <select
                      value={locationData.type}
                      onChange={(e) => handleTypeChange(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                    >
                      <option value="PROVINCE">Province</option>
                      <option value="DISTRICT">District</option>
                      <option value="SECTOR">Sector</option>
                      <option value="CELL">Cell</option>
                      <option value="VILLAGE">Village</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.5 12l7.5-7.5 7.5 7.5M2.5 19.5l7.5-7.5 7.5 7.5"></path>
                        </svg>
                        <span>
                          Parent Location
                          {locationData.type === 'PROVINCE' && ' (Optional for Province)'}
                        </span>
                      </div>
                    </label>
                    <select
                      value={locationData.parentId}
                      onChange={(e) => setLocationData({...locationData, parentId: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                      disabled={locationData.type === 'PROVINCE' && modalMode === 'add'}
                    >
                      <option value="">
                        {locationData.type === 'PROVINCE' ? 'No parent (Province is top-level)' : 'Select parent location'}
                      </option>
                      {getParentOptions().map((location) => (
                        <option key={location.locationId} value={location.locationId}>
                          {location.name} ({location.type})
                        </option>
                      ))}
                    </select>
                    {locationData.type === 'PROVINCE' && modalMode === 'add' ? (
                      <p className="text-xs text-gray-400 mt-2">Provinces are top-level locations with no parent</p>
                    ) : (
                      <p className="text-xs text-gray-400 mt-2">
                        {locationData.type === 'DISTRICT' && 'Select a Province'}
                        {locationData.type === 'SECTOR' && 'Select a District'}
                        {locationData.type === 'CELL' && 'Select a Sector'}
                        {locationData.type === 'VILLAGE' && 'Select a Cell'}
                      </p>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        <div className="flex items-center space-x-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                          </svg>
                          <span>Latitude</span>
                        </div>
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={locationData.centerLatitude}
                        onChange={(e) => setLocationData({...locationData, centerLatitude: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                        placeholder="Optional"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        <div className="flex items-center space-x-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                          </svg>
                          <span>Longitude</span>
                        </div>
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={locationData.centerLongitude}
                        onChange={(e) => setLocationData({...locationData, centerLongitude: e.target.value})}
                        className="w-full px-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all"
                        placeholder="Optional"
                      />
                    </div>
                  </div>
                </div>
                
                <div className="p-6 border-t border-red-900/30 flex space-x-3">
                  <button
                    onClick={() => {
                      setShowModal(false);
                      resetLocationData();
                      setError('');
                    }}
                    className="flex-1 py-3 bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 rounded-lg transition-all border border-gray-700/50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveLocation}
                    disabled={!locationData.name.trim()}
                    className="flex-1 py-3 bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-all shadow-lg shadow-red-900/30"
                  >
                    {modalMode === 'add' ? 'Create Location' : 'Update Location'}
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

export default Locations;