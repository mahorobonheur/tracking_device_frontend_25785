import { useState } from 'react';

const DeviceTable = ({ devices, sortConfig, onSort, onDeviceClick }) => {
  const [selectedDevices, setSelectedDevices] = useState([]);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedDevices(devices.map(d => d.deviceId));
    } else {
      setSelectedDevices([]);
    }
  };

  const handleSelectDevice = (deviceId) => {
    setSelectedDevices(prev =>
      prev.includes(deviceId)
        ? prev.filter(id => id !== deviceId)
        : [...prev, deviceId]
    );
  };

  const getStatusBadge = (device) => {
    const isOnline = device.lastReportedAt && 
      new Date(device.lastReportedAt) > new Date(Date.now() - 5 * 60 * 1000);
    
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
        isOnline
          ? 'bg-green-500/20 text-green-400'
          : 'bg-yellow-500/20 text-yellow-400'
      }`}>
        <span className={`w-2 h-2 rounded-full mr-2 ${
          isOnline ? 'bg-green-400' : 'bg-yellow-400'
        }`}></span>
        {isOnline ? 'Online' : 'Offline'}
      </span>
    );
  };

  const getTimeAgo = (dateString) => {
    if (!dateString) return 'Never';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-gray-700/50">
            <th className="py-3 px-4 text-left">
              <input
                type="checkbox"
                checked={selectedDevices.length === devices.length && devices.length > 0}
                onChange={handleSelectAll}
                className="rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-gray-900"
              />
            </th>
            <th className="py-3 px-4 text-left text-sm font-medium text-gray-300">
              <button
                onClick={() => onSort('model')}
                className="flex items-center space-x-1 hover:text-white transition-colors"
              >
                <span>Device</span>
                {sortConfig.key === 'model' && (
                  <svg className={`w-4 h-4 ${sortConfig.direction === 'asc' ? 'transform rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7"></path>
                  </svg>
                )}
              </button>
            </th>
            <th className="py-3 px-4 text-left text-sm font-medium text-gray-300">
              <button
                onClick={() => onSort('imei')}
                className="flex items-center space-x-1 hover:text-white transition-colors"
              >
                <span>IMEI/Serial</span>
                {sortConfig.key === 'imei' && (
                  <svg className={`w-4 h-4 ${sortConfig.direction === 'asc' ? 'transform rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7"></path>
                  </svg>
                )}
              </button>
            </th>
            <th className="py-3 px-4 text-left text-sm font-medium text-gray-300">Status</th>
            <th className="py-3 px-4 text-left text-sm font-medium text-gray-300">
              <button
                onClick={() => onSort('lastReportedAt')}
                className="flex items-center space-x-1 hover:text-white transition-colors"
              >
                <span>Last Seen</span>
                {sortConfig.key === 'lastReportedAt' && (
                  <svg className={`w-4 h-4 ${sortConfig.direction === 'asc' ? 'transform rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 15l7-7 7 7"></path>
                  </svg>
                )}
              </button>
            </th>
            <th className="py-3 px-4 text-left text-sm font-medium text-gray-300">Owner</th>
            <th className="py-3 px-4 text-left text-sm font-medium text-gray-300">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700/30">
          {devices.map((device) => (
            <tr
              key={device.deviceId}
              className="hover:bg-gray-700/30 transition-colors cursor-pointer"
              onClick={() => onDeviceClick(device.deviceId)}
            >
              <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
                <input
                  type="checkbox"
                  checked={selectedDevices.includes(device.deviceId)}
                  onChange={() => handleSelectDevice(device.deviceId)}
                  className="rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500 focus:ring-offset-gray-900"
                />
              </td>
              <td className="py-4 px-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                    </svg>
                  </div>
                  <div>
                    <div className="font-medium text-white">{device.model}</div>
                    <div className="text-xs text-gray-400">
                      {device.registrationDate ? 
                        new Date(device.registrationDate).toLocaleDateString() : 'N/A'
                      }
                    </div>
                  </div>
                </div>
              </td>
              <td className="py-4 px-4">
                <div className="space-y-1">
                  <div className="font-mono text-sm text-gray-300">{device.imei}</div>
                  {device.serialNumber && (
                    <div className="text-xs text-gray-400">SN: {device.serialNumber}</div>
                  )}
                </div>
              </td>
              <td className="py-4 px-4">
                {getStatusBadge(device)}
              </td>
              <td className="py-4 px-4">
                <div className="space-y-1">
                  <div className="text-sm text-gray-300">
                    {getTimeAgo(device.lastReportedAt)}
                  </div>
                  {device.lastReportedAt && (
                    <div className="text-xs text-gray-400">
                      {new Date(device.lastReportedAt).toLocaleTimeString()}
                    </div>
                  )}
                </div>
              </td>
              <td className="py-4 px-4">
                {device.primaryUser ? (
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 flex items-center justify-center">
                      <span className="text-xs font-semibold text-white">
                        {device.primaryUser.fullName?.charAt(0) || 'U'}
                      </span>
                    </div>
                    <div>
                      <div className="text-sm text-white">{device.primaryUser.fullName}</div>
                      <div className="text-xs text-gray-400">{device.primaryUser.email}</div>
                    </div>
                  </div>
                ) : (
                  <span className="text-sm text-gray-400">Unassigned</span>
                )}
              </td>
              <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => onDeviceClick(device.deviceId)}
                    className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-lg transition-colors"
                    title="View Details"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
                    </svg>
                  </button>
                  <button
                    className="p-2 text-gray-400 hover:text-blue-400 hover:bg-gray-700/50 rounded-lg transition-colors"
                    title="Edit"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                    </svg>
                  </button>
                  <button
                    className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-700/50 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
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
  );
};

export default DeviceTable;