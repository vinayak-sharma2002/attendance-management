import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { MapPin, Clock, User, Building } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

// Browser fingerprinting function
const generateDeviceFingerprint = () => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'top';
  ctx.font = '14px Arial';
  ctx.fillText('Device fingerprint', 2, 2);
  
  const fingerprint = [
    navigator.userAgent,
    navigator.language,
    screen.width + 'x' + screen.height,
    new Date().getTimezoneOffset(),
    canvas.toDataURL()
  ].join('|');
  
  // Simple hash function
  let hash = 0;
  for (let i = 0; i < fingerprint.length; i++) {
    const char = fingerprint.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  return Math.abs(hash).toString();
};

const EmployeeCheckIn = () => {
  const [employees, setEmployees] = useState([]);
  const [sites, setSites] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedSite, setSelectedSite] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [lastCheckInTime, setLastCheckInTime] = useState(null);

  useEffect(() => {
    fetchEmployees();
    fetchSites();
    getCurrentLocation();
  }, []);

  const fetchEmployees = async () => {
    try {
      const response = await axios.get('/employees');
      setEmployees(response.data);
    } catch (error) {
      toast.error('Failed to load employees');
    }
  };

  const fetchSites = async () => {
    try {
      const response = await axios.get('/sites');
      setSites(response.data);
    } catch (error) {
      toast.error('Failed to load sites');
    }
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCurrentLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
      },
      (error) => {
        toast.error('Unable to get your location. Please enable location services.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCheckIn = async () => {
    if (!selectedEmployee || !selectedSite) {
      toast.error('Please select both employee and site');
      return;
    }

    if (!currentLocation) {
      toast.error('Location not available. Please refresh and allow location access.');
      return;
    }

    setIsLoading(true);
    
    try {
      const deviceFingerprint = generateDeviceFingerprint();
      
      const response = await axios.post('/check-in', {
        employee_id: selectedEmployee,
        site_id: selectedSite,
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        device_fingerprint: deviceFingerprint
      });

      toast.success(response.data.message);
      setIsCheckedIn(true);
      setLastCheckInTime(new Date());
      
      // Disable check-in for 1 hour
      setTimeout(() => {
        setIsCheckedIn(false);
      }, 60 * 60 * 1000); // 1 hour
      
    } catch (error) {
      const errorMessage = error.response?.data?.detail || 'Check-in failed';
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckOut = async () => {
    if (!selectedEmployee) {
      toast.error('Please select an employee');
      return;
    }

    if (!currentLocation) {
      toast.error('Location not available. Please refresh and allow location access.');
      return;
    }

    setIsLoading(true);
    
    try {
      const response = await axios.post('/check-out', {
        employee_id: selectedEmployee,
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude
      });

      toast.success(`${response.data.message}. Work hours: ${response.data.work_hours}`);
      
    } catch (error) {
      const errorMessage = error.response?.data?.detail || 'Check-out failed';
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const selectedEmployeeName = employees.find(emp => emp.id === selectedEmployee)?.name || '';
  const selectedSiteName = sites.find(site => site.id === selectedSite)?.name || '';

  return (
    <div className="max-w-2xl mx-auto">
      <Card data-testid="employee-checkin-card" className="shadow-xl border-0 bg-white/90 backdrop-blur-sm">
        <CardHeader className="text-center pb-6">
          <CardTitle className="text-3xl font-bold text-gray-800 flex items-center justify-center gap-3">
            <Clock className="h-8 w-8 text-blue-600" />
            Employee Check-In
          </CardTitle>
          <CardDescription className="text-lg text-gray-600 mt-2">
            Mark your attendance for today
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Location Status */}
          <div className="flex items-center justify-center p-4 bg-gray-50 rounded-lg">
            <MapPin className="h-5 w-5 text-green-600 mr-2" />
            <span className="text-sm text-gray-600">
              {currentLocation ? (
                <Badge variant="outline" className="bg-green-50 text-green-700">
                  Location: {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-red-50 text-red-700">
                  Getting location...
                </Badge>
              )}
            </span>
          </div>

          {/* Employee Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <User className="h-4 w-4" />
              Select Employee
            </label>
            <Select data-testid="employee-select" value={selectedEmployee || undefined} onValueChange={setSelectedEmployee}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose an employee" />
              </SelectTrigger>
              <SelectContent>
                {employees.map((employee) => (
                  <SelectItem key={employee.id} value={employee.id}>
                    {employee.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Site Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <Building className="h-4 w-4" />
              Select Site
            </label>
            <Select data-testid="site-select" value={selectedSite || undefined} onValueChange={setSelectedSite}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose a site" />
              </SelectTrigger>
              <SelectContent>
                {sites.map((site) => (
                  <SelectItem key={site.id} value={site.id}>
                    {site.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Selected Info */}
          {(selectedEmployeeName || selectedSiteName) && (
            <div className="p-4 bg-blue-50 rounded-lg space-y-2">
              <h4 className="font-medium text-blue-900">Selected Details:</h4>
              {selectedEmployeeName && (
                <p className="text-sm text-blue-800">Employee: {selectedEmployeeName}</p>
              )}
              {selectedSiteName && (
                <p className="text-sm text-blue-800">Site: {selectedSiteName}</p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            <Button
              data-testid="check-in-btn"
              onClick={handleCheckIn}
              disabled={isLoading || isCheckedIn || !selectedEmployee || !selectedSite || !currentLocation}
              className="w-full h-12 text-lg font-semibold bg-green-600 hover:bg-green-700 disabled:bg-gray-300"
            >
              {isLoading ? 'Processing...' : isCheckedIn ? 'Checked In ✓' : 'Check In'}
            </Button>
            
            <Button
              data-testid="check-out-btn"
              onClick={handleCheckOut}
              disabled={isLoading || !selectedEmployee || !currentLocation}
              variant="outline"
              className="w-full h-12 text-lg font-semibold border-2 border-red-500 text-red-600 hover:bg-red-50"
            >
              {isLoading ? 'Processing...' : 'Check Out'}
            </Button>
          </div>

          {/* Status Messages */}
          {isCheckedIn && lastCheckInTime && (
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-green-800 font-medium">
                ✓ Checked in at {lastCheckInTime.toLocaleTimeString()}
              </p>
              <p className="text-sm text-green-600 mt-1">
                You cannot check in again for 1 hour
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default EmployeeCheckIn;