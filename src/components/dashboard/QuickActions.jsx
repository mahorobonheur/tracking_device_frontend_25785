const QuickActions = ({ navigate }) => {
  const actions = [
    {
      title: 'Add New Device',
      description: 'Register a new PC or mobile device for tracking',
      icon: 'M12 6v6m0 0v6m0-6h6m-6 0H6',
      gradient: 'from-red-600 to-pink-600',
      hoverGradient: 'from-red-700 to-pink-700',
      bgGradient: 'from-red-50 to-white',
      onClick: () => navigate('/devices?add=true')
    },
    {
      title: 'Generate Report',
      description: 'Create detailed device tracking reports',
      icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7',
      gradient: 'from-red-500 to-pink-500',
      hoverGradient: 'from-red-600 to-pink-600',
      bgGradient: 'from-red-50 to-white',
      onClick: () => console.log('Generate Report clicked')
    },
    {
      title: 'Location View',
      description: 'View all devices on interactive map',
      icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
      gradient: 'from-red-400 to-pink-400',
      hoverGradient: 'from-red-500 to-pink-500',
      bgGradient: 'from-red-50 to-white',
      onClick: () => navigate('/locations')
    },
  ];

  return (
    <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
      {actions.map((action, index) => (
        <button
          key={index}
          onClick={action.onClick}
          className={`bg-gradient-to-br ${action.bgGradient} rounded-2xl border border-red-100 p-6 text-left transition-all duration-300 transform hover:-translate-y-1 hover:shadow-xl group`}
        >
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
  );
};

export default QuickActions;