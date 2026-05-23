# Smart Irrigation System

A full-stack smart irrigation system with Node.js/Express backend and interactive HTML frontend.

## Features
- Real-time irrigation monitoring
- MySQL database integration
- RESTful API endpoints
- Responsive frontend interface
- Automated scheduling with node-cron

## Tech Stack
- **Backend:** Node.js, Express.js
- **Database:** MySQL
- **Frontend:** HTML, CSS, JavaScript
- **Dependencies:** axios, cors, mysql2, node-cron

## Prerequisites
- Node.js installed
- MySQL Server running
- npm packages

## Installation

1. Install dependencies:
```bash
npm install
```

2. Set up the database:
```bash
mysql -u root -p < Smart_irrigation.sql
```

3. Start the backend server:
```bash
npm start
```

The server will run on `http://localhost:3000`

## Usage

1. Open the frontend:
```
http://localhost:3000/frontend.html
```

2. Use the interface to:
   - Monitor irrigation systems
   - Schedule watering times
   - View system status
   - Manage device settings

## Project Structure
```
.
├── app.js                 # Express server & API endpoints
├── frontend.html          # Web interface
├── seed.js                # Database seed data
├── Smart_irrigation.sql   # Database schema
├── package.json           # Dependencies
└── README.md              # This file
```

## API Endpoints
All endpoints are implemented in `app.js` and documented in the SETUP_GUIDE.md file.

## License
MIT

## Author
Smart Irrigation System Team
