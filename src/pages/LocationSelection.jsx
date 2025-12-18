import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const LocationSelection = () => {
  const { user, fetchUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [cells, setCells] = useState([]);
  const [villages, setVillages] = useState([]);

  const [selectedRole, setSelectedRole] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedSector, setSelectedSector] = useState('');
  const [selectedCell, setSelectedCell] = useState('');
  const [selectedVillage, setSelectedVillage] = useState('');

  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('role'); // 'role', 'location'

  // Available roles
  const roles = [
    { value: 'ADMIN', label: 'Administrator', color: 'from-purple-600 to-violet-500', description: 'Full system access' },
    { value: 'TECHNICIAN', label: 'Technician', color: 'from-blue-600 to-cyan-500', description: 'Device maintenance & tracking' },
    { value: 'USER', label: 'Standard User', color: 'from-green-600 to-emerald-500', description: 'Basic device usage' }
  ];

  // Calculate progress
  useEffect(() => {
    let steps = 0;
    let totalSteps = 6; // role + 5 location steps
    
    if (selectedRole) steps++;
    if (selectedProvince) steps++;
    if (selectedDistrict) steps++;
    if (selectedSector) steps++;
    if (selectedCell) steps++;
    if (selectedVillage) steps++;
    
    setProgress((steps / totalSteps) * 100);
  }, [selectedRole, selectedProvince, selectedDistrict, selectedSector, selectedCell, selectedVillage]);

  // Load provinces
  useEffect(() => {
    if (currentStep === 'location') {
      fetchProvinces();
    }
  }, [currentStep]);

  const fetchProvinces = async () => {
    try {
      const response = await fetch('http://localhost:8080/api/locations/type?type=PROVINCE&size=100', {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setProvinces(data.content || []);
      }
    } catch (err) {
      console.error('Error fetching provinces:', err);
    }
  };

  const fetchChildren = async (parentId, setter) => {
    try {
      const response = await fetch(`http://localhost:8080/api/locations/${parentId}/children`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setter(data);
      }
    } catch (err) {
      console.error('Error fetching children:', err);
      setter([]);
    }
  };

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
  };

  const handleNextStep = () => {
    if (currentStep === 'role' && selectedRole) {
      setCurrentStep('location');
    }
  };

  const handlePrevStep = () => {
    if (currentStep === 'location') {
      setCurrentStep('role');
    }
  };

  const handleProvinceChange = (e) => {
    const provinceId = e.target.value;
    setSelectedProvince(provinceId);
    setSelectedDistrict('');
    setSelectedSector('');
    setSelectedCell('');
    setSelectedVillage('');
    setDistricts([]);
    setSectors([]);
    setCells([]);
    setVillages([]);
    
    if (provinceId) {
      fetchChildren(provinceId, setDistricts);
    }
  };

  const handleDistrictChange = (e) => {
    const districtId = e.target.value;
    setSelectedDistrict(districtId);
    setSelectedSector('');
    setSelectedCell('');
    setSelectedVillage('');
    setSectors([]);
    setCells([]);
    setVillages([]);
    
    if (districtId) {
      fetchChildren(districtId, setSectors);
    }
  };

  const handleSectorChange = (e) => {
    const sectorId = e.target.value;
    setSelectedSector(sectorId);
    setSelectedCell('');
    setSelectedVillage('');
    setCells([]);
    setVillages([]);
    
    if (sectorId) {
      fetchChildren(sectorId, setCells);
    }
  };

  const handleCellChange = (e) => {
    const cellId = e.target.value;
    setSelectedCell(cellId);
    setSelectedVillage('');
    setVillages([]);
    
    if (cellId) {
      fetchChildren(cellId, setVillages);
    }
  };

  const handleVillageChange = (e) => {
    setSelectedVillage(e.target.value);
  };

  const handleCompleteSetup = async () => {
    if (!selectedRole) {
      setError('Please select a role');
      return;
    }

    if (!selectedVillage) {
      setError('Please select a complete location hierarchy ending with a village');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
   
      const roleResponse = await fetch(`http://localhost:8080/api/users/${user.userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          role: selectedRole
        })
      });

      if (!roleResponse.ok) {
        const errorData = await roleResponse.json();
        throw new Error(errorData.error || 'Failed to assign role');
      }

    
      const locationResponse = await fetch(`http://localhost:8080/api/users/${user.userId}/assign-location`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          locationId: selectedVillage
        })
      });

      const data = await locationResponse.json();

      if (!locationResponse.ok) {
        throw new Error(data.error || 'Failed to assign location');
      }

      setSuccess('Setup completed successfully! OTP has been sent to your email. Redirecting...');
      
      await fetchUser();
      
      setTimeout(() => {
        navigate('/verify-otp');
      }, 2000);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-red-500 border-t-transparent mb-4"></div>
          <p className="text-gray-300 text-lg">Loading user...</p>
        </div>
      </div>
    );
  }

  const getRoleIcon = (role) => {
    switch(role) {
      case 'ADMIN': return 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z';
      case 'TECHNICIAN': return 'M10.5 6a7.5 7.5 0 107.5 7.5h-7.5V6z M13.5 13.5H21A7.5 7.5 0 0013.5 6v7.5z';
      case 'USER': return 'M16 7a4 4 0 11-8 0 4 4 0 018 0z M12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z';
      default: return 'M12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z';
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-r from-red-600 to-pink-500 rounded-2xl shadow-2xl mb-6">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"></path>
            </svg>
          </div>
          <h1 className="text-4xl font-bold text-white mb-3">
            <span className="bg-gradient-to-r from-red-400 to-pink-300 bg-clip-text text-transparent">
              Complete Your Setup
            </span>
          </h1>
          <p className="text-gray-400 text-lg">Configure your role and device location for tracking</p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8 max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">Setup Progress</span>
            <span className="text-sm font-medium text-red-400">{Math.round(progress)}%</span>
          </div>
          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-red-600 to-pink-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <div className="flex justify-between mt-2">
            <span className={`text-xs ${currentStep === 'role' || selectedRole ? 'text-red-400' : 'text-gray-600'}`}>Role Selection</span>
            <span className={`text-xs ${currentStep === 'location' ? 'text-red-400' : 'text-gray-600'}`}>Location Setup</span>
            <span className="text-xs text-gray-600">Complete</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <div className="bg-gray-900/50 backdrop-blur-xl rounded-2xl shadow-2xl border border-red-900/30 overflow-hidden">
              <div className="p-8 border-b border-red-900/30 bg-gradient-to-r from-red-900/10 to-pink-900/10">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-red-600/20 to-pink-500/20 border border-red-700/30 flex items-center justify-center">
                    <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold text-white">
                      {currentStep === 'role' ? 'Select Your Role' : 'Device Location Setup'}
                    </h2>
                    <p className="text-gray-400">
                      {currentStep === 'role' 
                        ? 'Choose your role to determine system access permissions' 
                        : 'Select your device\'s operational location in Rwanda'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-8">
                {error && (
                  <div className="mb-6 bg-red-900/30 border border-red-700/50 rounded-xl p-4 flex items-start space-x-3 animate-pulse">
                    <svg className="w-6 h-6 text-red-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    <p className="text-red-300">{error}</p>
                  </div>
                )}

                {success && (
                  <div className="mb-6 bg-green-900/30 border border-green-700/50 rounded-xl p-4 flex items-start space-x-3">
                    <svg className="w-6 h-6 text-green-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                    </svg>
                    <p className="text-green-300">{success}</p>
                  </div>
                )}

                {/* Role Selection Step */}
                {currentStep === 'role' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {roles.map((role) => (
                        <button
                          key={role.value}
                          onClick={() => handleRoleSelect(role.value)}
                          className={`p-6 rounded-xl border-2 transition-all duration-300 transform hover:-translate-y-1 ${
                            selectedRole === role.value
                              ? `border-red-500 bg-gradient-to-br ${role.color.replace('from-', 'from-').replace('to-', 'to-')}/20`
                              : 'border-gray-700/50 bg-gray-800/30 hover:border-red-900/50 hover:bg-gray-800/50'
                          }`}
                        >
                          <div className="flex flex-col items-center text-center space-y-4">
                            <div className={`w-16 h-16 rounded-full flex items-center justify-center bg-gradient-to-r ${role.color} shadow-lg`}>
                              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getRoleIcon(role.value)}></path>
                              </svg>
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-white mb-1">{role.label}</h3>
                              <p className="text-gray-400 text-sm">{role.description}</p>
                            </div>
                            {selectedRole === role.value && (
                              <div className="w-6 h-6 rounded-full bg-gradient-to-r from-red-600 to-pink-500 flex items-center justify-center">
                                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                                </svg>
                              </div>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Next Button */}
                    <div className="flex justify-end pt-6">
                      <button
                        onClick={handleNextStep}
                        disabled={!selectedRole}
                        className={`px-8 py-3 rounded-xl font-semibold text-white transition-all duration-300 transform hover:-translate-y-1 ${
                          selectedRole
                            ? 'bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 shadow-lg hover:shadow-xl shadow-red-900/30'
                            : 'bg-gray-700 cursor-not-allowed'
                        }`}
                      >
                        Continue to Location Setup →
                      </button>
                    </div>
                  </div>
                )}

                {/* Location Selection Step */}
                {currentStep === 'location' && (
                  <div className="space-y-6">
                    {/* Selected Role Display */}
                    <div className="p-6 bg-gradient-to-r from-red-900/20 to-pink-900/20 rounded-2xl border border-red-900/30">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-r ${
                            roles.find(r => r.value === selectedRole)?.color
                          }`}>
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={getRoleIcon(selectedRole)}></path>
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-white">Selected Role</h3>
                            <p className="text-gray-300">
                              {roles.find(r => r.value === selectedRole)?.label}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={handlePrevStep}
                          className="px-4 py-2 text-sm text-gray-400 hover:text-white hover:bg-gray-800/50 rounded-lg transition-colors"
                        >
                          Change Role
                        </button>
                      </div>
                    </div>

                    {/* Location Steps */}
                    <div className="space-y-6">
                      {[
                        { 
                          label: "Province", 
                          value: selectedProvince, 
                          onChange: handleProvinceChange, 
                          options: provinces,
                          placeholder: "Select Province",
                          disabled: loading,
                          icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'
                        },
                        { 
                          label: "District", 
                          value: selectedDistrict, 
                          onChange: handleDistrictChange, 
                          options: districts,
                          placeholder: "Select District",
                          disabled: loading || !selectedProvince,
                          icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4'
                        },
                        { 
                          label: "Sector", 
                          value: selectedSector, 
                          onChange: handleSectorChange, 
                          options: sectors,
                          placeholder: "Select Sector",
                          disabled: loading || !selectedDistrict,
                          icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7'
                        },
                        { 
                          label: "Cell", 
                          value: selectedCell, 
                          onChange: handleCellChange, 
                          options: cells,
                          placeholder: "Select Cell",
                          disabled: loading || !selectedSector,
                          icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z'
                        },
                        { 
                          label: "Village", 
                          value: selectedVillage, 
                          onChange: handleVillageChange, 
                          options: villages,
                          placeholder: "Select Village",
                          disabled: loading || !selectedCell,
                          icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z'
                        },
                      ].map((step, index) => (
                        <div key={step.label} className="relative">
                          <div className="absolute -left-10 top-0 w-8 h-8 rounded-full bg-gray-800 border-2 border-red-900/30 flex items-center justify-center">
                            <span className="text-gray-300 font-medium">{index + 1}</span>
                          </div>
                          <div className="ml-8">
                            <label className="block text-sm font-medium text-gray-300 mb-2">
                              {step.label} <span className="text-red-400">*</span>
                            </label>
                            <div className="relative">
                              <div className="absolute left-3 top-1/2 transform -translate-y-1/2">
                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={step.icon}></path>
                                </svg>
                              </div>
                              <select
                                value={step.value}
                                onChange={step.onChange}
                                disabled={step.disabled}
                                className="w-full pl-12 pr-4 py-3 bg-gray-800/50 border border-red-900/30 rounded-xl text-white focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all disabled:opacity-50"
                              >
                                <option value="">{step.placeholder}</option>
                                {step.options.map(option => (
                                  <option key={option.locationId} value={option.locationId}>
                                    {option.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Selected Location Preview */}
                    {selectedVillage && (
                      <div className="mt-8 p-6 bg-gradient-to-r from-red-900/30 to-pink-900/30 rounded-2xl border border-red-900/30">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-lg font-semibold text-white">Selected Location</h3>
                          <div className="px-3 py-1 bg-red-500/20 rounded-full">
                            <span className="text-red-300 text-sm font-medium">Ready to Assign</span>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-red-600/20 to-pink-500/20 border border-red-700/30 flex items-center justify-center">
                            <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                            </svg>
                          </div>
                          <div>
                            <p className="text-white font-medium">
                              {villages.find(v => v.locationId === selectedVillage)?.name}
                            </p>
                            <p className="text-gray-400 text-sm">Final location for device tracking</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex justify-between pt-6">
                      <button
                        onClick={handlePrevStep}
                        className="px-8 py-3 bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 rounded-xl font-medium transition-all border border-gray-700/50"
                      >
                        ← Back to Role Selection
                      </button>
                      <button
                        onClick={handleCompleteSetup}
                        disabled={loading || !selectedVillage}
                        className={`px-8 py-3 rounded-xl font-semibold text-white transition-all duration-300 transform hover:-translate-y-1 ${
                          loading || !selectedVillage
                            ? 'bg-gray-700 cursor-not-allowed'
                            : 'bg-gradient-to-r from-red-600 to-pink-500 hover:from-red-700 hover:to-pink-600 shadow-lg hover:shadow-xl shadow-red-900/30'
                        }`}
                      >
                        {loading ? (
                          <span className="flex items-center justify-center">
                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Completing Setup...
                          </span>
                        ) : (
                          'Complete Setup & Generate OTP'
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-gray-900/50 backdrop-blur-xl rounded-2xl shadow-2xl border border-red-900/30 p-8 sticky top-8">
              {/* User Info */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold text-white mb-4">Device Registration</h3>
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-red-600 to-pink-500 rounded-xl flex items-center justify-center">
                      <span className="text-white font-semibold text-lg">
                        {user?.fullName?.charAt(0) || user?.email?.charAt(0) || 'U'}
                      </span>
                    </div>
                    <div>
                      <p className="text-white font-medium">{user?.fullName || 'User'}</p>
                      <p className="text-gray-400 text-sm">{user?.email}</p>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-red-900/30">
                    <p className="text-gray-400 text-sm">Device tracking will be enabled for:</p>
                    <p className="text-white font-medium mt-1">PCs & Mobile Devices</p>
                  </div>
                </div>
              </div>

              {/* Info Cards */}
              <div className="space-y-4">
                <div className="p-4 bg-gradient-to-r from-red-900/20 to-pink-900/20 rounded-xl border border-red-900/30">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-r from-red-600/20 to-pink-500/20 flex items-center justify-center">
                      <svg className="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                      </svg>
                    </div>
                    <div>
                      <p className="text-white font-medium text-sm">Secure Tracking</p>
                      <p className="text-gray-400 text-xs">Location data encrypted</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-r from-blue-900/20 to-cyan-900/20 rounded-xl border border-blue-900/30">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-r from-blue-600/20 to-cyan-500/20 flex items-center justify-center">
                      <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                      </svg>
                    </div>
                    <div>
                      <p className="text-white font-medium text-sm">Real-time Updates</p>
                      <p className="text-gray-400 text-xs">Instant location tracking</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-gradient-to-r from-purple-900/20 to-violet-900/20 rounded-xl border border-purple-900/30">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-r from-purple-600/20 to-violet-500/20 flex items-center justify-center">
                      <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                      </svg>
                    </div>
                    <div>
                      <p className="text-white font-medium text-sm">24/7 Monitoring</p>
                      <p className="text-gray-400 text-xs">Continuous device tracking</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Setup Steps */}
              <div className="mt-8 pt-8 border-t border-red-900/30">
                <h4 className="text-white font-medium mb-4">Setup Steps</h4>
                <div className="space-y-3">
                  <div className={`flex items-center space-x-3 ${selectedRole ? 'text-green-400' : 'text-gray-400'}`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${selectedRole ? 'bg-green-500/20' : 'bg-gray-800'}`}>
                      {selectedRole ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                        </svg>
                      ) : (
                        <span className="text-xs">1</span>
                      )}
                    </div>
                    <span className="text-sm">Select Role</span>
                  </div>
                  <div className={`flex items-center space-x-3 ${selectedVillage ? 'text-green-400' : 'text-gray-400'}`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${selectedVillage ? 'bg-green-500/20' : 'bg-gray-800'}`}>
                      {selectedVillage ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                        </svg>
                      ) : (
                        <span className="text-xs">2</span>
                      )}
                    </div>
                    <span className="text-sm">Select Location</span>
                  </div>
                  <div className="flex items-center space-x-3 text-gray-400">
                    <div className="w-6 h-6 rounded-full bg-gray-800 flex items-center justify-center">
                      <span className="text-xs">3</span>
                    </div>
                    <span className="text-sm">Verify OTP</span>
                  </div>
                </div>
              </div>

              {/* Support */}
              <div className="mt-8 pt-8 border-t border-red-900/30">
                <p className="text-gray-400 text-sm mb-3">Need help with setup?</p>
                <button className="w-full py-2 px-4 bg-gray-800/50 hover:bg-gray-700/50 text-gray-300 rounded-lg transition-colors text-sm font-medium border border-gray-700/50">
                  Contact Support
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LocationSelection;