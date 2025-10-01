import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import axios from "axios";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import "@/App.css";

// Import Components
import EmployeeCheckIn from "@/components/EmployeeCheckIn";
import AdminDashboard from "@/components/AdminDashboard";
import AdminLogin from "@/components/AdminLogin";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Set up axios defaults
axios.defaults.baseURL = API;

function App() {
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [currentView, setCurrentView] = useState('employee'); // 'employee', 'admin'

  useEffect(() => {
    // Check if admin is already authenticated
    const token = localStorage.getItem('admin_token');
    if (token) {
      setIsAdminAuthenticated(true);
    }
  }, []);

  const handleAdminLogin = (token) => {
    localStorage.setItem('admin_token', token);
    setIsAdminAuthenticated(true);
    setCurrentView('admin');
    toast.success("Admin login successful!");
  };

  const handleAdminLogout = () => {
    localStorage.removeItem('admin_token');
    setIsAdminAuthenticated(false);
    setCurrentView('employee');
    toast.success("Logged out successfully!");
  };

  return (
    <div className="App">
      <BrowserRouter>
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100">
          {/* Navigation Header */}
          <nav className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex justify-between items-center h-16">
                <div className="flex items-center space-x-4">
                  <h1 className="text-xl font-bold text-gray-800">IntenCiv Diagnostics - Attendance Records</h1>
                </div>
                
                <div className="flex items-center space-x-4">
                  <button
                    data-testid="employee-view-btn"
                    onClick={() => setCurrentView('employee')}
                    className={`px-4 py-2 rounded-lg transition-all ${
                      currentView === 'employee'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    Employee Check-In
                  </button>
                  
                  {isAdminAuthenticated ? (
                    <>
                      <button
                        data-testid="admin-dashboard-btn"
                        onClick={() => setCurrentView('admin')}
                        className={`px-4 py-2 rounded-lg transition-all ${
                          currentView === 'admin'
                            ? 'bg-green-600 text-white shadow-md'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        Admin Dashboard
                      </button>
                      <button
                        data-testid="admin-logout-btn"
                        onClick={handleAdminLogout}
                        className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all"
                      >
                        Logout
                      </button>
                    </>
                  ) : (
                    <button
                      data-testid="admin-login-btn"
                      onClick={() => setCurrentView('admin')}
                      className={`px-4 py-2 rounded-lg transition-all ${
                        currentView === 'admin'
                          ? 'bg-green-600 text-white shadow-md'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Admin Login
                    </button>
                  )}
                </div>
              </div>
            </div>
          </nav>

          {/* Main Content */}
          <main className="container mx-auto px-4 py-8">
            <Routes>
              <Route 
                path="/" 
                element={
                  <div>
                    {currentView === 'employee' && (
                      <EmployeeCheckIn />
                    )}
                    
                    {currentView === 'admin' && !isAdminAuthenticated && (
                      <AdminLogin onLogin={handleAdminLogin} />
                    )}
                    
                    {currentView === 'admin' && isAdminAuthenticated && (
                      <AdminDashboard />
                    )}
                  </div>
                } 
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
        
        <Toaster 
          position="top-right"
          expand={false}
          richColors
          closeButton
        />
      </BrowserRouter>
    </div>
  );
}

export default App;