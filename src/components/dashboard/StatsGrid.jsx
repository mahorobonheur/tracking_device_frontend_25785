const StatsGrid = ({ deviceStats }) => {
  const stats = [
    { 
      label: 'Total Devices', 
      value: deviceStats.total, 
      icon: 'M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z', 
      color: 'from-red-600 to-pink-500',
      bgColor: 'bg-gradient-to-br from-red-950/40 to-red-900/20'
    },
    { 
      label: 'Online Now', 
      value: deviceStats.online, 
      icon: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z', 
      color: 'from-emerald-500 to-green-400',
      bgColor: 'bg-gradient-to-br from-emerald-950/40 to-emerald-900/20'
    },
    { 
      label: 'Offline', 
      value: deviceStats.offline, 
      icon: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z', 
      color: 'from-amber-500 to-yellow-400',
      bgColor: 'bg-gradient-to-br from-amber-950/40 to-amber-900/20'
    },
    { 
      label: 'Alerts', 
      value: deviceStats.alerts, 
      icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.998-.833-2.732 0L4.342 16.5c-.77.833.192 2.5 1.732 2.5z', 
      color: 'from-red-500 to-rose-400',
      bgColor: 'bg-gradient-to-br from-rose-950/40 to-rose-900/20'
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat, index) => (
        <div key={index} className={`${stat.bgColor} backdrop-blur-sm rounded-2xl border border-red-900/30 p-6 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-black/30`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm font-medium mb-1">{stat.label}</p>
              <p className="text-3xl font-bold text-white mt-2">{stat.value}</p>
              <div className="flex items-center mt-2">
                <div className={`w-3 h-3 rounded-full ${stat.color.split(' ')[0]} mr-2`}></div>
                <span className="text-xs text-gray-400">Active monitoring</span>
              </div>
            </div>
            <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center shadow-lg shadow-black/30`}>
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={stat.icon}></path>
              </svg>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default StatsGrid;