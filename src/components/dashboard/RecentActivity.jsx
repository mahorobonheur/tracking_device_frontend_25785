const RecentActivity = ({ user, deviceStats }) => {
  const recentActivity = user?.devices
    ?.map(device => ({
      id: device.deviceId,
      device: device.model || device.deviceId,
      type: device.type || 'pc',
      status: device.lastReportedAt && 
        new Date(device.lastReportedAt) > new Date(Date.now() - 5 * 60 * 1000) ? 'online' : 'offline',
      location: device.location || 'Unknown',
      time: device.lastReportedAt 
        ? new Date(device.lastReportedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : 'Never'
    }))
    .slice(0, 4) || [];

  const getStatusColor = (status) => {
    switch(status) {
      case 'online': return { bg: 'from-emerald-100 to-green-50', text: 'text-emerald-700', dot: 'bg-emerald-500' };
      case 'offline': return { bg: 'from-red-100 to-pink-50', text: 'text-red-700', dot: 'bg-red-500' };
      default: return { bg: 'from-red-100 to-pink-50', text: 'text-red-700', dot: 'bg-red-500' };
    }
  };

  return (
    <div className="bg-gradient-to-br from-white to-red-50 rounded-2xl border border-red-100 p-6 shadow-lg">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold bg-gradient-to-r from-red-700 to-pink-700 bg-clip-text text-transparent">Recent Activity</h3>
        <button className="text-sm bg-gradient-to-r from-red-600 to-pink-600 bg-clip-text text-transparent hover:from-red-700 hover:to-pink-700 font-medium transition-all">
          View All →
        </button>
      </div>
      <div className="space-y-4">
        {recentActivity.length > 0 ? (
          recentActivity.map((activity) => {
            const statusColor = getStatusColor(activity.status);
            
            return (
              <div key={activity.id} className="flex items-center justify-between p-4 bg-gradient-to-r from-white to-red-50 rounded-xl border border-red-100 hover:border-red-300 transition-all duration-300">
                <div className="flex items-center space-x-4">
                  <div className={`w-10 h-10 rounded-lg bg-gradient-to-r ${statusColor.bg} flex items-center justify-center shadow-sm`}>
                    <svg className={`w-5 h-5 ${statusColor.text}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={activity.type === 'mobile' ? "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" : "M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"}></path>
                    </svg>
                  </div>
                  <div>
                    <p className="font-medium text-red-900">{activity.device}</p>
                    <p className="text-sm text-red-500">{activity.location}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gradient-to-r ${statusColor.bg} ${statusColor.text}`}>
                    <span className={`w-2 h-2 rounded-full mr-2 ${statusColor.dot}`}></span>
                    {activity.status.charAt(0).toUpperCase() + activity.status.slice(1)}
                  </span>
                  <p className="text-xs text-red-400 mt-1">{activity.time}</p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-r from-red-50 to-pink-50 flex items-center justify-center">
              <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
            <p className="text-red-500">No recent activity</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default RecentActivity;