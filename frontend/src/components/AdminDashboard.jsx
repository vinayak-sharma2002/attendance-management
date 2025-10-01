import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  Building, 
  Clock, 
  Settings, 
  Plus, 
  Trash2, 
  Calendar,
  MapPin,
  Eye,
  EyeOff
} from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const AdminDashboard = () => {
  const [employees, setEmployees] = useState([]);
  const [sites, setSites] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // Forms state
  const [newEmployee, setNewEmployee] = useState('');
  const [newSite, setNewSite] = useState({ name: '', latitude: '', longitude: '' });
  const [leaveForm, setLeaveForm] = useState({ employee_id: null, date: '', leave_type: null });
  const [passwordForm, setPasswordForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [showPasswords, setShowPasswords] = useState({ old: false, new: false, confirm: false });

  // Dialog states
  const [showEmployeeDialog, setShowEmployeeDialog] = useState(false);
  const [showSiteDialog, setShowSiteDialog] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    await Promise.all([
      fetchEmployees(),
      fetchSites(),
      fetchAttendanceRecords()
    ]);
  };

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

  const fetchAttendanceRecords = async () => {
    try {
      const token = localStorage.getItem('admin_token');
      const response = await axios.get('/attendance', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAttendanceRecords(response.data);
    } catch (error) {
      toast.error('Failed to load attendance records');
    }
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!newEmployee.trim()) return;

    setIsLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      await axios.post('/employees', 
        { name: newEmployee },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success('Employee added successfully');
      setNewEmployee('');
      setShowEmployeeDialog(false);
      fetchEmployees();
    } catch (error) {
      toast.error('Failed to add employee');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    if (!confirm('Are you sure you want to delete this employee?')) return;

    try {
      const token = localStorage.getItem('admin_token');
      await axios.delete(`/employees/${employeeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success('Employee deleted successfully');
      fetchEmployees();
    } catch (error) {
      toast.error('Failed to delete employee');
    }
  };

  const handleAddSite = async (e) => {
    e.preventDefault();
    if (!newSite.name.trim() || !newSite.latitude || !newSite.longitude) {
      toast.error('Please fill all site fields');
      return;
    }

    setIsLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      await axios.post('/sites', 
        {
          name: newSite.name,
          latitude: parseFloat(newSite.latitude),
          longitude: parseFloat(newSite.longitude)
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success('Site added successfully');
      setNewSite({ name: '', latitude: '', longitude: '' });
      setShowSiteDialog(false);
      fetchSites();
    } catch (error) {
      toast.error('Failed to add site');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteSite = async (siteId) => {
    if (!confirm('Are you sure you want to delete this site?')) return;

    try {
      const token = localStorage.getItem('admin_token');
      await axios.delete(`/sites/${siteId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success('Site deleted successfully');
      fetchSites();
    } catch (error) {
      toast.error('Failed to delete site');
    }
  };

  const handleMarkLeave = async (e) => {
    e.preventDefault();
    if (!leaveForm.employee_id || !leaveForm.date || !leaveForm.leave_type) {
      toast.error('Please fill all leave fields');
      return;
    }

    setIsLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      await axios.post('/leave', leaveForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success('Leave marked successfully');
      setLeaveForm({ employee_id: '', date: '', leave_type: '' });
      setShowLeaveDialog(false);
      fetchAttendanceRecords();
    } catch (error) {
      toast.error('Failed to mark leave');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    
    if (!passwordForm.old_password || !passwordForm.new_password) {
      toast.error('Please fill all password fields');
      return;
    }
    
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast.error('New passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      await axios.post('/admin/change-password', 
        {
          old_password: passwordForm.old_password,
          new_password: passwordForm.new_password
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success('Password changed successfully');
      setPasswordForm({ old_password: '', new_password: '', confirm_password: '' });
      setShowPasswordDialog(false);
    } catch (error) {
      const errorMessage = error.response?.data?.detail || 'Failed to change password';
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDateTime = (dateTimeString) => {
    if (!dateTimeString) return 'N/A';
    const date = new Date(dateTimeString);
    return date.toLocaleString();
  };

  const formatWorkHours = (hours) => {
    if (!hours) return 'N/A';
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  const getLeaveTypeText = (leaveType) => {
    switch (leaveType) {
      case 'morning': return 'Morning Leave';
      case 'afternoon': return 'Afternoon Leave';
      case 'full_day': return 'Full Day Leave';
      default: return 'Present';
    }
  };

  const filteredAttendance = selectedEmployee && selectedEmployee !== 'all'
    ? attendanceRecords.filter(record => record.employee_id === selectedEmployee)
    : attendanceRecords;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-800">Admin Dashboard</h1>
        <div className="flex gap-2">
          <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
            <DialogTrigger asChild>
              <Button data-testid="change-password-btn" variant="outline" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Change Password
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Change Password</DialogTitle>
                <DialogDescription>Update your admin password</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="old_password">Current Password</Label>
                  <div className="relative">
                    <Input
                      id="old_password"
                      type={showPasswords.old ? 'text' : 'password'}
                      value={passwordForm.old_password}
                      onChange={(e) => setPasswordForm({...passwordForm, old_password: e.target.value})}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords({...showPasswords, old: !showPasswords.old})}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      {showPasswords.old ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new_password">New Password</Label>
                  <div className="relative">
                    <Input
                      id="new_password"
                      type={showPasswords.new ? 'text' : 'password'}
                      value={passwordForm.new_password}
                      onChange={(e) => setPasswordForm({...passwordForm, new_password: e.target.value})}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords({...showPasswords, new: !showPasswords.new})}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      {showPasswords.new ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm_password">Confirm New Password</Label>
                  <div className="relative">
                    <Input
                      id="confirm_password"
                      type={showPasswords.confirm ? 'text' : 'password'}
                      value={passwordForm.confirm_password}
                      onChange={(e) => setPasswordForm({...passwordForm, confirm_password: e.target.value})}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswords({...showPasswords, confirm: !showPasswords.confirm})}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2"
                    >
                      {showPasswords.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <Button type="submit" disabled={isLoading} className="w-full">
                  {isLoading ? 'Changing...' : 'Change Password'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="attendance" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="attendance">Attendance Records</TabsTrigger>
          <TabsTrigger value="employees">Employees</TabsTrigger>
          <TabsTrigger value="sites">Sites</TabsTrigger>
          <TabsTrigger value="leave">Mark Leave</TabsTrigger>
        </TabsList>

        <TabsContent value="attendance" className="space-y-4">
          <Card data-testid="attendance-records-card">
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Attendance Records
                  </CardTitle>
                  <CardDescription>View and manage employee attendance</CardDescription>
                </div>
                <Select value={selectedEmployee || undefined} onValueChange={setSelectedEmployee}>
                  <SelectTrigger className="w-64">
                    <SelectValue placeholder="Filter by employee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Employees</SelectItem>
                    {employees.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {employee.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border border-gray-300 px-4 py-2 text-left">Employee</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Site</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Date</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Check In</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Check Out</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Work Hours</th>
                      <th className="border border-gray-300 px-4 py-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAttendance.map((record) => (
                      <tr key={record.id} className="hover:bg-gray-50">
                        <td className="border border-gray-300 px-4 py-2">{record.employee_name}</td>
                        <td className="border border-gray-300 px-4 py-2">{record.site_name || 'N/A'}</td>
                        <td className="border border-gray-300 px-4 py-2">{record.date}</td>
                        <td className="border border-gray-300 px-4 py-2">{formatDateTime(record.check_in_time)}</td>
                        <td className="border border-gray-300 px-4 py-2">{formatDateTime(record.check_out_time)}</td>
                        <td className="border border-gray-300 px-4 py-2">{formatWorkHours(record.work_hours)}</td>
                        <td className="border border-gray-300 px-4 py-2">
                          {record.leave_type ? (
                            <Badge variant="secondary">{getLeaveTypeText(record.leave_type)}</Badge>
                          ) : record.check_out_time ? (
                            <Badge className="bg-green-100 text-green-800">Complete</Badge>
                          ) : record.check_in_time ? (
                            <Badge className="bg-blue-100 text-blue-800">Checked In</Badge>
                          ) : (
                            <Badge variant="outline">Absent</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="employees" className="space-y-4">
          <Card data-testid="employees-management-card">
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Employee Management
                  </CardTitle>
                  <CardDescription>Add and manage employees</CardDescription>
                </div>
                <Dialog open={showEmployeeDialog} onOpenChange={setShowEmployeeDialog}>
                  <DialogTrigger asChild>
                    <Button data-testid="add-employee-btn" className="flex items-center gap-2">
                      <Plus className="h-4 w-4" />
                      Add Employee
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add New Employee</DialogTitle>
                      <DialogDescription>Enter employee details</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddEmployee} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="employee_name">Employee Name</Label>
                        <Input
                          id="employee_name"
                          data-testid="employee-name-input"
                          value={newEmployee}
                          onChange={(e) => setNewEmployee(e.target.value)}
                          placeholder="Enter employee name"
                        />
                      </div>
                      <Button data-testid="submit-employee-btn" type="submit" disabled={isLoading} className="w-full">
                        {isLoading ? 'Adding...' : 'Add Employee'}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                {employees.map((employee) => (
                  <div key={employee.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <h3 className="font-medium">{employee.name}</h3>
                      <p className="text-sm text-gray-500">ID: {employee.id}</p>
                    </div>
                    <Button
                      onClick={() => handleDeleteEmployee(employee.id)}
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sites" className="space-y-4">
          <Card data-testid="sites-management-card">
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Building className="h-5 w-5" />
                    Site Management
                  </CardTitle>
                  <CardDescription>Add and manage work sites</CardDescription>
                </div>
                <Dialog open={showSiteDialog} onOpenChange={setShowSiteDialog}>
                  <DialogTrigger asChild>
                    <Button data-testid="add-site-btn" className="flex items-center gap-2">
                      <Plus className="h-4 w-4" />
                      Add Site
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add New Site</DialogTitle>
                      <DialogDescription>Enter site details and coordinates</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddSite} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="site_name">Site Name</Label>
                        <Input
                          id="site_name"
                          data-testid="site-name-input"
                          value={newSite.name}
                          onChange={(e) => setNewSite({...newSite, name: e.target.value})}
                          placeholder="Enter site name"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="latitude">Latitude</Label>
                          <Input
                            id="latitude"
                            data-testid="site-latitude-input"
                            type="number"
                            step="any"
                            value={newSite.latitude}
                            onChange={(e) => setNewSite({...newSite, latitude: e.target.value})}
                            placeholder="0.000000"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="longitude">Longitude</Label>
                          <Input
                            id="longitude"
                            data-testid="site-longitude-input"
                            type="number"
                            step="any"
                            value={newSite.longitude}
                            onChange={(e) => setNewSite({...newSite, longitude: e.target.value})}
                            placeholder="0.000000"
                          />
                        </div>
                      </div>
                      <Button data-testid="submit-site-btn" type="submit" disabled={isLoading} className="w-full">
                        {isLoading ? 'Adding...' : 'Add Site'}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                {sites.map((site) => (
                  <div key={site.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <h3 className="font-medium">{site.name}</h3>
                      <p className="text-sm text-gray-500 flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {site.latitude.toFixed(6)}, {site.longitude.toFixed(6)}
                      </p>
                    </div>
                    <Button
                      onClick={() => handleDeleteSite(site.id)}
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leave" className="space-y-4">
          <Card data-testid="leave-management-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Mark Leave
              </CardTitle>
              <CardDescription>Mark leave for employees</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleMarkLeave} className="space-y-4 max-w-md">
                <div className="space-y-2">
                  <Label htmlFor="leave_employee">Employee</Label>
                  <Select data-testid="leave-employee-select" value={leaveForm.employee_id || undefined} onValueChange={(value) => setLeaveForm({...leaveForm, employee_id: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee" />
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

                <div className="space-y-2">
                  <Label htmlFor="leave_date">Date</Label>
                  <Input
                    id="leave_date"
                    data-testid="leave-date-input"
                    type="date"
                    value={leaveForm.date}
                    onChange={(e) => setLeaveForm({...leaveForm, date: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="leave_type">Leave Type</Label>
                  <Select data-testid="leave-type-select" value={leaveForm.leave_type || undefined} onValueChange={(value) => setLeaveForm({...leaveForm, leave_type: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select leave type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="morning">Morning Leave</SelectItem>
                      <SelectItem value="afternoon">Afternoon Leave</SelectItem>
                      <SelectItem value="full_day">Full Day Leave</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button data-testid="submit-leave-btn" type="submit" disabled={isLoading} className="w-full">
                  {isLoading ? 'Marking Leave...' : 'Mark Leave'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminDashboard;