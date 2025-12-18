import { useNavigate } from 'react-router-dom';

const DeviceOverview = ({ user, navigate }) => {
  return (
    <div className="bg-gradient-to-br from-white to-red-50 rounded-2xl border border-red-100 p-6 shadow-lg">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold bg-gradient-to-r from-red-700 to-pink-700 bg-clip-text text-transparent">Device Overview</h3>
        <button 
          onClick={() => navigate('/devices')}
          className="text-sm bg-gradient-to-r from-red-600 to-pink-600 bg-clip-text text-transparent hover:from-red-700 hover:to-pink-700 font-medium transition-all"
        >
          View All →
        </button>
      </div>
      <div className="space-y-4">
        {user?.devices?.length > 0 ? (
          user.devices.slice(0, 4).map((device) => {
            const isOnline = device.lastReportedAt && 
              new Date(device.lastReportedAt) > new Date(Date.now() - 5 * 60 * 1000);
            
            return (
              <div 
                key={device.deviceId} 
                onClick={() => navigate(`/tracking/${device.deviceId}`)}
                className="flex items-center justify-between p-4 bg-gradient-to-r from-white to-red-50 rounded-xl border border-red-100 hover:border-red-300 transition-all duration-300 transform hover:scale-[1.02] cursor-pointer group"
              >
                <div className="flex items-center space-x-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shadow-sm ${isOnline ? 'bg-gradient-to-r from-emerald-100 to-green-50' : 'bg-gradient-to-r from-red-100 to-pink-50'}`}>
                    <svg className={`w-5 h-5 ${isOnline ? 'text-emerald-600' : 'text-red-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-red-900 group-hover:text-red-700">{device.model || 'Unknown Device'}</p>
                    <p className="text-sm text-red-500">{device.imei || device.deviceId}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${isOnline ? 'bg-gradient-to-r from-emerald-100 to-green-50 text-emerald-700' : 'bg-gradient-to-r from-red-100 to-pink-50 text-red-700'}`}>
                    <span className={`w-2 h-2 rounded-full mr-2 ${isOnline ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                  <p className="text-xs text-red-400 mt-1">
                    {device.lastReportedAt ? new Date(device.lastReportedAt).toLocaleTimeString() : 'Never'}
                  </p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-red-50 to-pink-50 flex items-center justify-center">
              <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
              </svg>
            </div>
            <p className="text-red-500 mb-2">No devices found</p>
            <button
              onClick={() => navigate('/devices')}
              className="text-sm bg-gradient-to-r from-red-600 to-pink-600 bg-clip-text text-transparent hover:from-red-700 hover:to-pink-700 font-medium"
            >
              Add your first device
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default DeviceOverview;