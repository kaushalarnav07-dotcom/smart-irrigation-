# Smart Irrigation System - Setup & Connection Guide

## ✅ Frontend & Backend Connection Status

**CONNECTED!** The frontend and backend are fully integrated. All API endpoints are implemented and ready to use.

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js installed
- MySQL Server running
- npm packages installed (`npm install`)

### Step 1: Database Setup
The database has already been created and populated with seed data. To verify it's working:

```powershell
cd "c:\Users\Lenovo\Downloads\folder_2_mod_comp\folder 2 mod"
# Database is already set up via Smart_irrigation.sql
```

### Step 2: Start the Backend Server
The backend server is currently running on `http://localhost:3000`.

To start it manually if needed:
```powershell
cd "c:\Users\Lenovo\Downloads\folder_2_mod_comp\folder 2 mod"
npm start
```

You should see:
```
Server running on http://localhost:3000
Connected to MySQL Database ✅
```

### Step 3: Access the Frontend
Open the frontend in your browser:
```
file:///c:/Users/Lenovo/Downloads/folder_2_mod_comp/folder%202%20mod/frontend.html
```

Or:
```
http://localhost:3000/frontend.html
```

---

## 📡 API Endpoints Connected

### Authentication & User Management
- **POST /save-user** - Save/create user
- **GET /user-fields?user_id=X** - Get fields for a user

### Field Management
- **GET /fields** - Get all registered fields
- **GET /add-field** - Register a new field with location coordinates

### Sensor Data
- **GET /sensor-data?field_id=X** - Get sensor readings for a field
- **POST /add-sensor-data** - Manually add sensor data

### Weather Data
- **GET /weather?field_id=X** - Fetch real-time weather (Open-Meteo API)
- **POST /add-weather-data** - Manually add weather data

### Irrigation Control
- **GET /run-irrigation** - Automatic irrigation decision (3-hourly)
- **POST /manual-irrigation** - Start/stop irrigation manually
- **GET /irrigation-logs?field_id=X** - Get irrigation history

### Analytics
- **GET /system-status?field_id=X** - Get current system status
- **GET /field-analytics?field_id=X&days=7** - Get analytics for a period
- **GET /water-usage** - Get water usage statistics

### Data Management
- **GET /crops** - Get all crop types
- **GET /soil-types** - Get all soil types
- **GET /simulate-sensors** - Run sensor simulation

### System
- **GET /system-health** - Check system health

---

## 🎯 Key Features

### 1. **Smart Irrigation Decision Engine**
The system automatically calculates irrigation requirements based on:
- Soil moisture levels
- Weather conditions (temperature, humidity, rainfall)
- Crop water requirements
- Soil retention factor
- Wind speed and evaporation rates

### 2. **Real-Time Monitoring**
- Live soil moisture tracking
- Current weather data via Open-Meteo API
- Temperature, humidity, and rainfall monitoring
- Automatic updates every hour

### 3. **User Management**
- Simple login system (name + email)
- Multiple fields per user
- User-specific field management

### 4. **Automated Scheduling**
- **Hourly**: Sensor simulation (evaporation, weather effects)
- **Every 3 hours**: Automatic irrigation checks
- **Daily at 6 AM**: Weather data update

---

## 📝 Database Structure

### Tables
1. **users** - User account information
2. **crops** - Crop types with water requirements
3. **soil_types** - Soil types with retention factors
4. **fields** - User's fields with location data
5. **sensor_data** - Soil moisture readings
6. **weather_data** - Weather information
7. **irrigation_logs** - Irrigation events history

### Sample Data
- Demo user: `demo@smart-irrigation.com`
- Test field: "Test Field" in Delhi (28.6139°N, 77.2090°E)
- Initial sensor data: 10 readings
- Crop types: 42 varieties (Rice, Wheat, Maize, Cotton, etc.)
- Soil types: 15 types (Sand to Clay)

---

## 🔧 Testing the Connection

### Test 1: Check Backend Health
```bash
curl http://localhost:3000/system-health
```

### Test 2: Get All Crops
```bash
curl http://localhost:3000/crops
```

### Test 3: Get Field Status
```bash
curl http://localhost:3000/system-status?field_id=1
```

### Test 4: Fetch Weather
```bash
curl http://localhost:3000/weather?field_id=1
```

---

## 🌐 Frontend Features

### Dashboard
- **Moisture Trend Chart** - 10-point moving average
- **Real-time Metrics** - Soil moisture, temperature, rainfall, pump status
- **AI Decision Engine** - Smart irrigation recommendations
- **Pump Controls** - Start/Stop irrigation manually

### Analytics Section
- Total water used (7 days)
- Average soil moisture
- Irrigation event count
- System efficiency percentage

### Field Management
- Register new fields with GPS coordinates
- Select crop type and soil type
- View all registered fields
- Switch between fields

### Settings
- Adjust moisture threshold
- Configure auto-irrigation mode
- Change active field

---

## 🐛 Troubleshooting

### Backend Not Responding
1. Check if MySQL is running
2. Verify port 3000 is available
3. Check database connection credentials
4. Look at console for error messages

### Frontend Not Loading Data
1. Verify backend is running (`npm start`)
2. Check browser console for CORS errors
3. Ensure database has sample data
4. Try refreshing the page

### Weather Data Not Updating
1. Check internet connection
2. Verify Open-Meteo API is accessible
3. Field must have valid coordinates
4. Check server logs for API errors

---

## 📊 Seed Data Details

### Populated Data
- **1 Demo User** - Can manage multiple fields
- **1 Test Field** - Location: Delhi (28.6139°N, 77.2090°E)
- **10 Sensor Readings** - Random moisture values
- **1 Weather Entry** - Temperature: 25°C, Humidity: 60%
- **1 Irrigation Log** - Initial "OFF" status

### To Reseed Database
```bash
node seed.js
```

---

## 🎓 How to Use

### 1. **Login**
   - Enter any name and email
   - System will create/update user automatically

### 2. **View Dashboard**
   - See real-time soil moisture
   - Check current weather conditions
   - View AI recommendations

### 3. **Register a Field**
   - Enter location (any place name)
   - Select crop type
   - Select soil type
   - System fetches GPS coordinates automatically

### 4. **Manual Irrigation**
   - Use Start/Stop buttons to control pump
   - View irrigation history

### 5. **View Analytics**
   - Switch to Analytics section
   - See water usage trends
   - Monitor system efficiency

### 6. **Auto Simulation**
   - Use "Run Sensor Simulation" to update moisture
   - Use "Fetch Live Weather" to get current conditions

---

## 📈 System Architecture

```
┌─────────────────────────────────────────────────┐
│           Frontend (frontend.html)              │
│  - Beautiful dashboard with Tailwind CSS        │
│  - Chart.js for visualization                   │
│  - Real-time UI updates                         │
└────────────────┬────────────────────────────────┘
                 │ HTTP/JSON (CORS enabled)
                 ▼
┌─────────────────────────────────────────────────┐
│      Backend (app.js - Express.js)              │
│  - RESTful API endpoints                        │
│  - Database queries (MySQL2)                    │
│  - Cron jobs for automation                     │
│  - AI decision engine                           │
└────────────────┬────────────────────────────────┘
                 │ Database connection pool
                 ▼
┌─────────────────────────────────────────────────┐
│    MySQL Database (smart_irrigation)            │
│  - 7 tables with relationships                  │
│  - 42 crop types                                │
│  - 15 soil types                                │
│  - Real-time sensor/weather data                │
└─────────────────────────────────────────────────┘
```

---

## ✨ Advanced Features

### Automated Irrigation Decision
The system uses advanced algorithms to decide irrigation:
- **Moisture-based**: If soil moisture < min_moisture for crop
- **Weather-based**: Considers temperature, humidity, wind, rainfall
- **Trend-based**: Predicts moisture drop rate
- **Soil-based**: Accounts for soil retention capacity

### Water Calculation Formula
```
Water = Crop_requirement × Area × Soil_factor
       × Temperature_adjustment
       × Humidity_adjustment
       × Wind_adjustment
       × Rainfall_adjustment
```

---

## 📞 Support

For issues or questions:
1. Check backend console for errors
2. Check browser console (F12) for frontend errors
3. Verify database connection
4. Check MySQL error logs
5. Verify API endpoints are responding

---

## 🔐 Security Notes

⚠️ **Current Setup**:
- CORS enabled for all origins (development only)
- Simple password authentication (demo purposes)
- No JWT tokens (development only)

⚠️ **For Production**:
- Restrict CORS to specific domains
- Implement proper authentication (JWT, OAuth)
- Use environment variables for credentials
- Add rate limiting
- Implement input validation & sanitization

---

## 📦 Dependencies

- `express` - Web framework
- `cors` - Cross-Origin Resource Sharing
- `mysql2` - MySQL client
- `axios` - HTTP requests (weather API)
- `node-cron` - Job scheduling

Frontend:
- Tailwind CSS - Utility-first CSS
- Chart.js - Charts and graphs
- Lucide icons - Icon library

---

**Last Updated**: April 29, 2026
**System Status**: ✅ Fully Connected and Running
