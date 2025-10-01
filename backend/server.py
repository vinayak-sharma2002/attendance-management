from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import hashlib
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import math

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

security = HTTPBearer()

# Helper function to calculate distance between two coordinates
def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance between two coordinates in meters using Haversine formula"""
    R = 6371000  # Earth's radius in meters
    
    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)
    
    a = math.sin(delta_lat/2)**2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(delta_lon/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    
    return R * c

# Data Models
class Admin(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    password_hash: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Employee(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Site(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    latitude: float
    longitude: float
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AttendanceRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    employee_id: str
    employee_name: str
    site_id: str
    site_name: str
    date: str  # YYYY-MM-DD format
    check_in_time: Optional[datetime] = None
    check_in_latitude: Optional[float] = None
    check_in_longitude: Optional[float] = None
    device_fingerprint: Optional[str] = None
    check_out_time: Optional[datetime] = None
    check_out_latitude: Optional[float] = None
    check_out_longitude: Optional[float] = None
    work_hours: Optional[float] = None
    leave_type: Optional[str] = None  # None, 'morning', 'afternoon', 'full_day'
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Request Models
class EmployeeCreate(BaseModel):
    name: str

class SiteCreate(BaseModel):
    name: str
    latitude: float
    longitude: float

class CheckInRequest(BaseModel):
    employee_id: str
    site_id: str
    latitude: float
    longitude: float
    device_fingerprint: str

class CheckOutRequest(BaseModel):
    employee_id: str
    latitude: float
    longitude: float

class LeaveRequest(BaseModel):
    employee_id: str
    date: str
    leave_type: str  # 'morning', 'afternoon', 'full_day'

class AdminLoginRequest(BaseModel):
    password: str

class AdminChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str

# Helper functions
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

async def verify_admin_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    # Simple token verification - in production, use proper JWT
    if credentials.credentials != "admin_authenticated":
        raise HTTPException(status_code=401, detail="Invalid authentication")
    return True

def prepare_for_mongo(data: Dict[str, Any]) -> Dict[str, Any]:
    """Prepare data for MongoDB storage"""
    if isinstance(data.get('check_in_time'), datetime):
        data['check_in_time'] = data['check_in_time'].isoformat()
    if isinstance(data.get('check_out_time'), datetime):
        data['check_out_time'] = data['check_out_time'].isoformat()
    if isinstance(data.get('created_at'), datetime):
        data['created_at'] = data['created_at'].isoformat()
    return data

def parse_from_mongo(item: Dict[str, Any]) -> Dict[str, Any]:
    """Parse data from MongoDB"""
    if isinstance(item.get('check_in_time'), str):
        item['check_in_time'] = datetime.fromisoformat(item['check_in_time'])
    if isinstance(item.get('check_out_time'), str):
        item['check_out_time'] = datetime.fromisoformat(item['check_out_time'])
    if isinstance(item.get('created_at'), str):
        item['created_at'] = datetime.fromisoformat(item['created_at'])
    return item

# Initialize admin account
@app.on_event("startup")
async def startup_event():
    # Create default admin account if not exists
    admin_exists = await db.admins.find_one()
    if not admin_exists:
        default_admin = Admin(password_hash=hash_password("admin123"))
        admin_dict = prepare_for_mongo(default_admin.dict())
        await db.admins.insert_one(admin_dict)
        print("Default admin created with password: admin123")

# Authentication Routes
@api_router.post("/admin/login")
async def admin_login(request: AdminLoginRequest):
    admin = await db.admins.find_one()
    if not admin or admin['password_hash'] != hash_password(request.password):
        raise HTTPException(status_code=401, detail="Invalid password")
    
    return {"token": "admin_authenticated", "message": "Login successful"}

@api_router.post("/admin/change-password")
async def change_password(request: AdminChangePasswordRequest, _: bool = Depends(verify_admin_token)):
    admin = await db.admins.find_one()
    if not admin or admin['password_hash'] != hash_password(request.old_password):
        raise HTTPException(status_code=401, detail="Invalid old password")
    
    new_hash = hash_password(request.new_password)
    await db.admins.update_one({}, {"$set": {"password_hash": new_hash}})
    
    return {"message": "Password changed successfully"}

# Employee Management Routes
@api_router.post("/employees", response_model=Employee)
async def create_employee(employee: EmployeeCreate, _: bool = Depends(verify_admin_token)):
    employee_obj = Employee(**employee.dict())
    employee_dict = prepare_for_mongo(employee_obj.dict())
    await db.employees.insert_one(employee_dict)
    return employee_obj

@api_router.get("/employees", response_model=List[Employee])
async def get_employees():
    employees = await db.employees.find().to_list(1000)
    return [Employee(**parse_from_mongo(emp)) for emp in employees]

@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str, _: bool = Depends(verify_admin_token)):
    result = await db.employees.delete_one({"id": employee_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"message": "Employee deleted successfully"}

# Site Management Routes
@api_router.post("/sites", response_model=Site)
async def create_site(site: SiteCreate, _: bool = Depends(verify_admin_token)):
    site_obj = Site(**site.dict())
    site_dict = prepare_for_mongo(site_obj.dict())
    await db.sites.insert_one(site_dict)
    return site_obj

@api_router.get("/sites", response_model=List[Site])
async def get_sites():
    sites = await db.sites.find().to_list(1000)
    return [Site(**parse_from_mongo(site)) for site in sites]

@api_router.delete("/sites/{site_id}")
async def delete_site(site_id: str, _: bool = Depends(verify_admin_token)):
    result = await db.sites.delete_one({"id": site_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Site not found")
    return {"message": "Site deleted successfully"}

# Attendance Routes
@api_router.post("/check-in")
async def check_in(request: CheckInRequest):
    today = datetime.now(timezone.utc).date().isoformat()
    
    # Get employee and site info
    employee = await db.employees.find_one({"id": request.employee_id})
    site = await db.sites.find_one({"id": request.site_id})
    
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    if not site:
        raise HTTPException(status_code=404, detail="Site not found")
    
    # Check geo-fencing (500 meters radius)
    distance = calculate_distance(
        request.latitude, request.longitude,
        site['latitude'], site['longitude']
    )
    
    if distance > 500:  # 500 meters
        raise HTTPException(
            status_code=400, 
            detail=f"You are {distance:.0f}m away from the site. Must be within 500m to check in."
        )
    
    # Check if already checked in today
    existing_record = await db.attendance.find_one({
        "employee_id": request.employee_id,
        "date": today
    })
    
    if existing_record and existing_record.get('check_in_time'):
        raise HTTPException(status_code=400, detail="You have already checked in for today")
    
    # Check if trying to check in within 1 hour
    one_hour_ago = datetime.now(timezone.utc) - timedelta(hours=1)
    recent_checkin = await db.attendance.find_one({
        "employee_id": request.employee_id,
        "check_in_time": {"$gte": one_hour_ago.isoformat()}
    })
    
    if recent_checkin:
        raise HTTPException(status_code=400, detail="Cannot check in again within 1 hour")
    
    # Create or update attendance record
    check_in_time = datetime.now(timezone.utc)
    
    if existing_record:
        # Update existing record
        update_data = {
            "check_in_time": check_in_time.isoformat(),
            "check_in_latitude": request.latitude,
            "check_in_longitude": request.longitude,
            "device_fingerprint": request.device_fingerprint,
            "site_id": request.site_id,
            "site_name": site['name']
        }
        await db.attendance.update_one(
            {"id": existing_record['id']},
            {"$set": update_data}
        )
    else:
        # Create new record
        attendance = AttendanceRecord(
            employee_id=request.employee_id,
            employee_name=employee['name'],
            site_id=request.site_id,
            site_name=site['name'],
            date=today,
            check_in_time=check_in_time,
            check_in_latitude=request.latitude,
            check_in_longitude=request.longitude,
            device_fingerprint=request.device_fingerprint
        )
        
        attendance_dict = prepare_for_mongo(attendance.dict())
        await db.attendance.insert_one(attendance_dict)
    
    return {"message": "Good day, you have marked your attendance for today.", "check_in_time": check_in_time}

@api_router.post("/check-out")
async def check_out(request: CheckOutRequest):
    today = datetime.now(timezone.utc).date().isoformat()
    
    # Find today's attendance record
    attendance = await db.attendance.find_one({
        "employee_id": request.employee_id,
        "date": today
    })
    
    if not attendance or not attendance.get('check_in_time'):
        raise HTTPException(status_code=400, detail="Oops… you have not marked attendance today.")
    
    if attendance.get('check_out_time'):
        raise HTTPException(status_code=400, detail="You have already checked out for today")
    
    # Calculate work hours
    check_in_time = datetime.fromisoformat(attendance['check_in_time'])
    check_out_time = datetime.now(timezone.utc)
    work_duration = check_out_time - check_in_time
    work_hours = work_duration.total_seconds() / 3600  # Convert to hours
    
    # Update attendance record
    update_data = {
        "check_out_time": check_out_time.isoformat(),
        "check_out_latitude": request.latitude,
        "check_out_longitude": request.longitude,
        "work_hours": round(work_hours, 2)
    }
    
    await db.attendance.update_one(
        {"id": attendance['id']},
        {"$set": update_data}
    )
    
    return {
        "message": "Check-out successful", 
        "work_hours": round(work_hours, 2),
        "check_out_time": check_out_time
    }

@api_router.get("/attendance", response_model=List[AttendanceRecord])
async def get_attendance(_: bool = Depends(verify_admin_token)):
    records = await db.attendance.find().sort("date", -1).to_list(1000)
    return [AttendanceRecord(**parse_from_mongo(record)) for record in records]

@api_router.get("/attendance/employee/{employee_id}")
async def get_employee_attendance(employee_id: str, _: bool = Depends(verify_admin_token)):
    records = await db.attendance.find({"employee_id": employee_id}).sort("date", -1).to_list(1000)
    return [AttendanceRecord(**parse_from_mongo(record)) for record in records]

@api_router.post("/leave")
async def mark_leave(request: LeaveRequest, _: bool = Depends(verify_admin_token)):
    employee = await db.employees.find_one({"id": request.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    # Check if record exists for the date
    existing_record = await db.attendance.find_one({
        "employee_id": request.employee_id,
        "date": request.date
    })
    
    if existing_record:
        # Update existing record
        await db.attendance.update_one(
            {"id": existing_record['id']},
            {"$set": {"leave_type": request.leave_type}}
        )
    else:
        # Create new leave record
        leave_record = AttendanceRecord(
            employee_id=request.employee_id,
            employee_name=employee['name'],
            site_id="",
            site_name="",
            date=request.date,
            leave_type=request.leave_type
        )
        
        leave_dict = prepare_for_mongo(leave_record.dict())
        await db.attendance.insert_one(leave_dict)
    
    return {"message": f"Leave marked successfully for {employee['name']}"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()