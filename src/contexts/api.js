// API Service Layer
const API_BASE = 'http://localhost:8080/api';

export const api = {
  // Auth
  getCurrentUser: () => fetch(`${API_BASE}/current-user`, { credentials: 'include' }),
  logout: () => fetch(`${API_BASE}/logout`, { method: 'POST', credentials: 'include' }),
  
  // Dashboard
  getDashboardStats: () => fetch(`${API_BASE}/dashboard/stats`, { credentials: 'include' }),
  getRecentActivity: () => fetch(`${API_BASE}/dashboard/recent-activity`, { credentials: 'include' }),
  getDevicesOverview: () => fetch(`${API_BASE}/dashboard/devices/overview`, { credentials: 'include' }),
  getAlertsSummary: () => fetch(`${API_BASE}/dashboard/alerts/summary`, { credentials: 'include' }),
  
  // Devices
  getDevices: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/devices?${query}`, { credentials: 'include' });
  },
  
  getDevice: (id) => fetch(`${API_BASE}/devices/get/${id}`, { credentials: 'include' }),
  
  createDevice: (device) => fetch(`${API_BASE}/devices/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(device)
  }),
  
  updateDevice: (id, device) => fetch(`${API_BASE}/devices/update/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(device)
  }),
  
  deleteDevice: (id) => fetch(`${API_BASE}/devices/delete/${id}`, {
    method: 'DELETE',
    credentials: 'include'
  }),
  
  searchDevices: (query, page = 0, size = 10) => {
    const params = new URLSearchParams({ search: query, page, size });
    return fetch(`${API_BASE}/devices/search?${params}`, { credentials: 'include' });
  },
  
  // Locations
  getDeviceLocations: (deviceId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/tracking/${deviceId}/history?${query}`, { credentials: 'include' });
  },
  
  reportLocation: (deviceId, lat, lng, address, userId) => 
    fetch(`${API_BASE}/tracking/report?deviceId=${deviceId}&latitude=${lat}&longitude=${lng}&recordedAddress=${encodeURIComponent(address)}&recordedById=${userId}`, {
      method: 'POST',
      credentials: 'include'
    }),
  
  // Alerts
  getAlerts: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return fetch(`${API_BASE}/alerts?${query}`, { credentials: 'include' });
  },
  
  getAlert: (id) => fetch(`${API_BASE}/alerts/${id}`, { credentials: 'include' }),
  
  markAlertResolved: (id) => fetch(`${API_BASE}/alerts/${id}/resolve`, {
    method: 'PUT',
    credentials: 'include'
  }),
  
  // Search
  globalSearch: (query, page = 0, size = 10) => 
    fetch(`${API_BASE}/search/global?query=${encodeURIComponent(query)}&page=${page}&size=${size}`, {
      credentials: 'include'
    }),
  
  quickSearch: (query) => 
    fetch(`${API_BASE}/search/quick?query=${encodeURIComponent(query)}`, {
      credentials: 'include'
    }),
  
  // Users
  assignLocation: (userId, locationId) => 
    fetch(`${API_BASE}/users/${userId}/assign-location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ locationId })
    }),
  
  verifyOtp: (email, otp) => 
    fetch(`${API_BASE}/users/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, otp })
    }),
  
  resendOtp: (userId) => 
    fetch(`${API_BASE}/users/${userId}/resend-otp`, {
      method: 'POST',
      credentials: 'include'
    })
};

// Response handler
export const handleResponse = async (response) => {
  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Request failed');
  }
  return response.json();
};

// Fetch with error handling
export const fetchWithAuth = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  
  if (response.status === 401) {
 
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Request failed');
  }
  
  return response.json();
};