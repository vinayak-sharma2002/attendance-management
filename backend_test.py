import requests
import sys
import json
from datetime import datetime, timedelta

class AttendanceAPITester:
    def __init__(self, base_url="https://worktime-monitor-6.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
        # Test data
        self.test_employee_id = None
        self.test_site_id = None

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if headers:
            test_headers.update(headers)
        
        if self.admin_token and 'Authorization' not in test_headers:
            test_headers['Authorization'] = f'Bearer {self.admin_token}'

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        print(f"   Method: {method}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            
            if success:
                print(f"   Status: {response.status_code} ✅")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    self.log_test(name, True)
                    return True, response_data
                except:
                    self.log_test(name, True)
                    return True, {}
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                try:
                    error_detail = response.json()
                    error_msg += f" - {error_detail}"
                except:
                    error_msg += f" - {response.text[:100]}"
                
                print(f"   Status: {response.status_code} ❌")
                print(f"   Error: {error_msg}")
                self.log_test(name, False, error_msg)
                return False, {}

        except Exception as e:
            error_msg = f"Request failed: {str(e)}"
            print(f"   Exception: {error_msg}")
            self.log_test(name, False, error_msg)
            return False, {}

    def test_admin_login(self):
        """Test admin login functionality"""
        print("\n" + "="*50)
        print("TESTING ADMIN AUTHENTICATION")
        print("="*50)
        
        # Test with correct password
        success, response = self.run_test(
            "Admin Login (Correct Password)",
            "POST",
            "admin/login",
            200,
            data={"password": "admin123"}
        )
        
        if success and 'token' in response:
            self.admin_token = response['token']
            print(f"   Admin token obtained: {self.admin_token}")
            return True
        
        # Test with wrong password
        self.run_test(
            "Admin Login (Wrong Password)",
            "POST", 
            "admin/login",
            401,
            data={"password": "wrongpassword"}
        )
        
        return success

    def test_employee_management(self):
        """Test employee CRUD operations"""
        print("\n" + "="*50)
        print("TESTING EMPLOYEE MANAGEMENT")
        print("="*50)
        
        # Get initial employees
        success, employees = self.run_test(
            "Get Employees (Initial)",
            "GET",
            "employees",
            200
        )
        
        initial_count = len(employees) if success else 0
        print(f"   Initial employee count: {initial_count}")
        
        # Create test employee
        success, response = self.run_test(
            "Create Employee",
            "POST",
            "employees",
            200,
            data={"name": "Test Employee"}
        )
        
        if success and 'id' in response:
            self.test_employee_id = response['id']
            print(f"   Created employee ID: {self.test_employee_id}")
        
        # Get employees after creation
        success, employees = self.run_test(
            "Get Employees (After Creation)",
            "GET",
            "employees", 
            200
        )
        
        if success:
            new_count = len(employees)
            print(f"   Employee count after creation: {new_count}")
            if new_count == initial_count + 1:
                self.log_test("Employee Count Verification", True)
            else:
                self.log_test("Employee Count Verification", False, f"Expected {initial_count + 1}, got {new_count}")
        
        return self.test_employee_id is not None

    def test_site_management(self):
        """Test site CRUD operations"""
        print("\n" + "="*50)
        print("TESTING SITE MANAGEMENT")
        print("="*50)
        
        # Get initial sites
        success, sites = self.run_test(
            "Get Sites (Initial)",
            "GET",
            "sites",
            200
        )
        
        initial_count = len(sites) if success else 0
        print(f"   Initial site count: {initial_count}")
        
        # Create test site (Downtown Office coordinates)
        success, response = self.run_test(
            "Create Site",
            "POST",
            "sites",
            200,
            data={
                "name": "Test Site",
                "latitude": 40.7128,
                "longitude": -74.0060
            }
        )
        
        if success and 'id' in response:
            self.test_site_id = response['id']
            print(f"   Created site ID: {self.test_site_id}")
        
        # Get sites after creation
        success, sites = self.run_test(
            "Get Sites (After Creation)",
            "GET",
            "sites",
            200
        )
        
        if success:
            new_count = len(sites)
            print(f"   Site count after creation: {new_count}")
            if new_count == initial_count + 1:
                self.log_test("Site Count Verification", True)
            else:
                self.log_test("Site Count Verification", False, f"Expected {initial_count + 1}, got {new_count}")
        
        return self.test_site_id is not None

    def test_attendance_operations(self):
        """Test check-in/check-out functionality"""
        print("\n" + "="*50)
        print("TESTING ATTENDANCE OPERATIONS")
        print("="*50)
        
        if not self.test_employee_id or not self.test_site_id:
            self.log_test("Attendance Tests", False, "Missing employee or site ID")
            return False
        
        # Test check-in within geo-fence (close to site coordinates)
        success, response = self.run_test(
            "Check-In (Within Geo-fence)",
            "POST",
            "check-in",
            200,
            data={
                "employee_id": self.test_employee_id,
                "site_id": self.test_site_id,
                "latitude": 40.7128,  # Same as site
                "longitude": -74.0060,  # Same as site
                "device_fingerprint": "test_device_123"
            }
        )
        
        # Test duplicate check-in (should fail)
        self.run_test(
            "Check-In (Duplicate - Should Fail)",
            "POST",
            "check-in",
            400,
            data={
                "employee_id": self.test_employee_id,
                "site_id": self.test_site_id,
                "latitude": 40.7128,
                "longitude": -74.0060,
                "device_fingerprint": "test_device_123"
            }
        )
        
        # Test check-in outside geo-fence (should fail)
        self.run_test(
            "Check-In (Outside Geo-fence - Should Fail)",
            "POST",
            "check-in",
            400,
            data={
                "employee_id": self.test_employee_id,
                "site_id": self.test_site_id,
                "latitude": 41.0000,  # Far from site
                "longitude": -75.0000,  # Far from site
                "device_fingerprint": "test_device_123"
            }
        )
        
        # Test check-out
        success, response = self.run_test(
            "Check-Out",
            "POST",
            "check-out",
            200,
            data={
                "employee_id": self.test_employee_id,
                "latitude": 40.7128,
                "longitude": -74.0060
            }
        )
        
        if success and 'work_hours' in response:
            print(f"   Work hours calculated: {response['work_hours']}")
        
        return True

    def test_leave_management(self):
        """Test leave marking functionality"""
        print("\n" + "="*50)
        print("TESTING LEAVE MANAGEMENT")
        print("="*50)
        
        if not self.test_employee_id:
            self.log_test("Leave Management Tests", False, "Missing employee ID")
            return False
        
        # Test marking different types of leave
        today = datetime.now().strftime('%Y-%m-%d')
        tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
        
        leave_types = ['morning', 'afternoon', 'full_day']
        
        for i, leave_type in enumerate(leave_types):
            test_date = (datetime.now() + timedelta(days=i+2)).strftime('%Y-%m-%d')
            success, response = self.run_test(
                f"Mark Leave ({leave_type.replace('_', ' ').title()})",
                "POST",
                "leave",
                200,
                data={
                    "employee_id": self.test_employee_id,
                    "date": test_date,
                    "leave_type": leave_type
                }
            )
        
        return True

    def test_attendance_records(self):
        """Test attendance records retrieval"""
        print("\n" + "="*50)
        print("TESTING ATTENDANCE RECORDS")
        print("="*50)
        
        # Get all attendance records
        success, records = self.run_test(
            "Get All Attendance Records",
            "GET",
            "attendance",
            200
        )
        
        if success:
            print(f"   Total attendance records: {len(records)}")
            
            # Check if our test records are present
            test_records = [r for r in records if r.get('employee_id') == self.test_employee_id]
            print(f"   Test employee records: {len(test_records)}")
            
            if test_records:
                self.log_test("Test Records Found", True)
            else:
                self.log_test("Test Records Found", False, "No records found for test employee")
        
        # Get employee-specific attendance
        if self.test_employee_id:
            success, employee_records = self.run_test(
                "Get Employee Attendance Records",
                "GET",
                f"attendance/employee/{self.test_employee_id}",
                200
            )
            
            if success:
                print(f"   Employee-specific records: {len(employee_records)}")
        
        return True

    def test_error_handling(self):
        """Test various error conditions"""
        print("\n" + "="*50)
        print("TESTING ERROR HANDLING")
        print("="*50)
        
        # Test with non-existent employee
        self.run_test(
            "Check-In (Non-existent Employee)",
            "POST",
            "check-in",
            404,
            data={
                "employee_id": "non-existent-id",
                "site_id": self.test_site_id or "test-site",
                "latitude": 40.7128,
                "longitude": -74.0060,
                "device_fingerprint": "test_device"
            }
        )
        
        # Test with non-existent site
        self.run_test(
            "Check-In (Non-existent Site)",
            "POST",
            "check-in",
            404,
            data={
                "employee_id": self.test_employee_id or "test-employee",
                "site_id": "non-existent-site",
                "latitude": 40.7128,
                "longitude": -74.0060,
                "device_fingerprint": "test_device"
            }
        )
        
        # Test check-out without check-in
        self.run_test(
            "Check-Out (Without Check-In)",
            "POST",
            "check-out",
            400,
            data={
                "employee_id": self.test_employee_id or "test-employee",
                "latitude": 40.7128,
                "longitude": -74.0060
            }
        )
        
        return True

    def cleanup_test_data(self):
        """Clean up test data"""
        print("\n" + "="*50)
        print("CLEANING UP TEST DATA")
        print("="*50)
        
        # Delete test employee
        if self.test_employee_id:
            self.run_test(
                "Delete Test Employee",
                "DELETE",
                f"employees/{self.test_employee_id}",
                200
            )
        
        # Delete test site
        if self.test_site_id:
            self.run_test(
                "Delete Test Site",
                "DELETE",
                f"sites/{self.test_site_id}",
                200
            )

    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting Attendance Management API Tests")
        print(f"Base URL: {self.base_url}")
        print(f"API URL: {self.api_url}")
        
        try:
            # Test admin authentication first
            if not self.test_admin_login():
                print("❌ Admin login failed - stopping tests")
                return False
            
            # Test employee management
            self.test_employee_management()
            
            # Test site management
            self.test_site_management()
            
            # Test attendance operations
            self.test_attendance_operations()
            
            # Test leave management
            self.test_leave_management()
            
            # Test attendance records
            self.test_attendance_records()
            
            # Test error handling
            self.test_error_handling()
            
            # Clean up
            self.cleanup_test_data()
            
        except Exception as e:
            print(f"❌ Test execution failed: {str(e)}")
            return False
        
        # Print final results
        print("\n" + "="*60)
        print("FINAL TEST RESULTS")
        print("="*60)
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        # Print failed tests
        failed_tests = [t for t in self.test_results if not t['success']]
        if failed_tests:
            print("\n❌ FAILED TESTS:")
            for test in failed_tests:
                print(f"   - {test['test']}: {test['details']}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = AttendanceAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())