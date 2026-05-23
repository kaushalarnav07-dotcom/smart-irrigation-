const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");
const axios = require("axios");
const cron = require("node-cron");

const app = express();
app.use(cors({
    origin: '*', // Allow all origins (open for local HTML file)
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type']
})); // Enable CORS for all routes
app.use(express.json()); // Parse JSON bodies
app.use(express.static(__dirname, { type: 'text/html' })); // Serve frontend.html and static files

// Explicitly serve frontend
app.get('/frontend.html', (req, res) => {
    res.sendFile(__dirname + '/frontend.html');
});

const PORT = 3000;

const db = mysql.createPool({
    host: "localhost",
    user: "root",
    password: "mysql",
    database: "smart_irrigation",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test the pool on startup
db.promise().query("SELECT 1")
    .then(() => console.log("Connected to MySQL Database ✅"))
    .catch(err => console.error("Database connection failed:", err));

app.get("/", (req, res) => {
    res.send("Smart Irrigation Backend Running 🌱");
});

// Get all crops for dropdown
app.get("/crops", async (req, res) => {
    try {
        const [crops] = await db.promise().query("SELECT id, name, min_moisture, max_moisture FROM crops ORDER BY name");
        res.json(crops);
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to fetch crops");
    }
});

// Get all soil types for dropdown
app.get("/soil-types", async (req, res) => {
    try {
        const [soilTypes] = await db.promise().query("SELECT id, name, retention_factor FROM soil_types ORDER BY name");
        res.json(soilTypes);
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to fetch soil types");
    }
});

// Get all users
app.get("/users", async (req, res) => {
    try {
        const [users] = await db.promise().query("SELECT id, name, email, created_at FROM users ORDER BY created_at DESC");
        res.json(users);
    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to fetch users");
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

// On-demand sensor simulation for a single field
app.get("/simulate-sensors", async (req, res) => {
    try {
        const fieldId = req.query.field_id;
        if (!fieldId) return res.status(400).json({ error: "field_id required" });

        // Get last moisture reading
        const [lastReading] = await db.promise().query(`
            SELECT soil_moisture FROM sensor_data
            WHERE field_id = ? ORDER BY recorded_at DESC LIMIT 1
        `, [fieldId]);

        let moisture = lastReading.length === 0
            ? Math.floor(Math.random() * (60 - 40 + 1)) + 40
            : lastReading[0].soil_moisture;

        // Evaporation
        moisture -= Math.random() * 2;

        // Weather effect
        const [weatherRows] = await db.promise().query(`
            SELECT temperature, rainfall_mm FROM weather_data
            WHERE field_id = ? ORDER BY recorded_at DESC LIMIT 1
        `, [fieldId]);
        if (weatherRows.length > 0) {
            moisture -= (weatherRows[0].temperature - 25) * 0.05;
            moisture += weatherRows[0].rainfall_mm * 0.8;
        }

        // Irrigation effect
        const [irrigation] = await db.promise().query(`
            SELECT status, water_amount FROM irrigation_logs
            WHERE field_id = ? ORDER BY decision_time DESC LIMIT 1
        `, [fieldId]);
        if (irrigation.length > 0 && irrigation[0].status === "ON") {
            moisture += irrigation[0].water_amount / 100;
        }

        moisture = Math.max(10, Math.min(90, moisture));

        await db.promise().query(
            "INSERT INTO sensor_data (field_id, soil_moisture) VALUES (?, ?)",
            [fieldId, moisture]
        );

        res.json({ message: "Sensor simulated successfully", soil_moisture: moisture });

    } catch (error) {
        console.error(error);
        res.status(500).send("Sensor simulation failed");
    }
});

app.get("/add-field", async (req, res) => {
    try {
        const { user_id, crop_id, soil_type_id, field_area, location } = req.query;

        if (!user_id || !crop_id || !soil_type_id || !field_area || !location) {
            return res.status(400).json({ error: "All field details are required" });
        }

        // 🔎 Convert location → lat/long
        const geoResponse = await axios.get(
            `https://geocoding-api.open-meteo.com/v1/search?name=${location}&count=1`
        );

        if (!geoResponse.data.results || geoResponse.data.results.length === 0) {
            return res.status(404).json({ error: "Location not found" });
        }

        const latitude = geoResponse.data.results[0].latitude;
        const longitude = geoResponse.data.results[0].longitude;

        // 💾 Store in database using promises
        const [result] = await db.promise().query(
            "INSERT INTO fields (user_id, crop_id, soil_type_id, field_area, location, latitude, longitude) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [user_id, crop_id, soil_type_id, field_area, location, latitude, longitude]
        );

        res.json({
            message: "Field added successfully ✅",
            fieldId: result.insertId,
            latitude,
            longitude
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to add field: " + error.message });
    }
});
app.get("/fields", async (req, res) => {

    try {

        const [fields] = await db.promise().query(`
            SELECT f.id,
                   f.field_area,
                   f.location,
                   f.latitude,
                   f.longitude,
                   c.name AS crop,
                   s.name AS soil_type
            FROM fields f
            JOIN crops c ON f.crop_id = c.id
            JOIN soil_types s ON f.soil_type_id = s.id
        `);

        res.json(fields);

    } catch (error) {

        console.error(error);
        res.status(500).send("Failed to fetch fields");

    }

});
app.get("/sensor-data", async (req, res) => {

    try {

        const fieldId = req.query.field_id;

        if (!fieldId) {
            return res.status(400).json({ error: "field_id required" });
        }

        const [data] = await db.promise().query(`
            SELECT soil_moisture, recorded_at
            FROM sensor_data
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 10
        `, [fieldId]);

        res.json(data);

    } catch (error) {

        console.error(error);
        res.status(500).send("Failed to fetch sensor data");

    }

});
app.get("/weather", async (req, res) => {
    try {
        const fieldId = req.query.field_id;

        if (!fieldId) {
            return res.status(400).json({ error: "field_id required" });
        }

        // 🔎 Get field from DB using promises
        const [fields] = await db.promise().query("SELECT * FROM fields WHERE id = ?", [fieldId]);
        
        if (fields.length === 0) {
            return res.status(404).json({ error: "Field not found" });
        }

        const { latitude, longitude } = fields[0];

        // 🌦 Fetch weather using stored coordinates
        const response = await axios.get(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,precipitation,rain,wind_speed_10m`
        );

        const current = response.data.current;

        const temperature = current.temperature_2m;
        const humidity = current.relative_humidity_2m;
        const rainfall = current.rain;
        const windSpeed = current.wind_speed_10m;
        const rainPredicted = rainfall > 0;

        // 💾 Insert weather data using promises
        await db.promise().query(
            "INSERT INTO weather_data (field_id, temperature, humidity, rain_predicted, rainfall_mm, wind_speed) VALUES (?, ?, ?, ?, ?, ?)",
            [fieldId, temperature, humidity, rainPredicted, rainfall, windSpeed]
        );

        res.json({
            message: "Weather saved dynamically 🌱",
            temperature,
            humidity,
            rainfall,
            windSpeed
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error fetching weather: " + error.message });
    }
});
app.get("/irrigation-logs", async (req, res) => {
    try {
        const fieldId = req.query.field_id;
        if (!fieldId) return res.status(400).json({ error: "field_id required" });

        const [logs] = await db.promise().query(`
            SELECT id, water_amount, status, reason, decision_time
            FROM irrigation_logs
            WHERE field_id = ?
            ORDER BY decision_time DESC
        `, [fieldId]);

        res.json(logs);

    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to fetch irrigation logs");
    }
});
app.get("/system-status", async (req, res) => {
    try {
        const fieldId = req.query.field_id;
        if (!fieldId) return res.status(400).json({ error: "field_id required" });

        console.log("Fetching system status for field_id:", fieldId);

        // Field info
        const [fields] = await db.promise().query(`
            SELECT f.id, f.field_area, f.location, c.name AS crop, s.name AS soil_type
            FROM fields f
            JOIN crops c ON f.crop_id = c.id
            JOIN soil_types s ON f.soil_type_id = s.id
            WHERE f.id = ?
        `, [fieldId]);
        console.log("Fields result:", fields);
        if (fields.length === 0) return res.status(404).json({ error: "Field not found" });

        // Latest weather
        const [weatherRows] = await db.promise().query(`
            SELECT temperature, humidity, rainfall_mm, wind_speed, rain_predicted, recorded_at
            FROM weather_data
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 1
        `, [fieldId]);
        console.log("Weather result:", weatherRows);

        // Latest moisture
        const [moistureRows] = await db.promise().query(`
            SELECT soil_moisture, recorded_at
            FROM sensor_data
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 1
        `, [fieldId]);
        console.log("Moisture result:", moistureRows);

        // Last irrigation
        const [lastIrrigation] = await db.promise().query(`
            SELECT water_amount, status, reason, decision_time
            FROM irrigation_logs
            WHERE field_id = ?
            ORDER BY decision_time DESC
            LIMIT 1
        `, [fieldId]);
        console.log("Irrigation result:", lastIrrigation);

        res.json({
            field: fields[0],
            latest_weather: weatherRows[0] || null,
            latest_moisture: moistureRows[0] || null,
            last_irrigation: lastIrrigation[0] || null
        });

    } catch (error) {
        console.error("System status error:", error);
        res.status(500).send("Failed to fetch system status");
    }
});
app.get("/water-usage", async (req, res) => {
    try {
        const [usage] = await db.promise().query(`
            SELECT field_id, SUM(water_amount) AS total_water_liters
            FROM irrigation_logs
            GROUP BY field_id
        `);
        res.json(usage);

    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to fetch water usage");
    }
});
async function updateWeatherForAllFields() {
    try {
        const [fields] = await db.promise().query("SELECT * FROM fields");

        for (let field of fields) {
            const lat = field.latitude;
            const lon = field.longitude;

            const response = await fetch(
                `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m&daily=rain_sum&timezone=auto`
            );

            const data = await response.json();

            const temperature = data.current.temperature_2m;
            const humidity = data.current.relative_humidity_2m;
            const rainfall_mm = data.daily.rain_sum[0];

            const rain_predicted = rainfall_mm > 5;

            await db.promise().query(
                `INSERT INTO weather_data 
                (field_id, temperature, humidity, rain_predicted, rainfall_mm) 
                VALUES (?, ?, ?, ?, ?)`,
                [field.id, temperature, humidity, rain_predicted, rainfall_mm]
            );

            console.log(`Weather updated for field ${field.id}`);
        }

    } catch (error) {
        console.error("Auto weather update failed:", error);
    }
}
//STEP 4: Schedule it daily at 6 AM
cron.schedule("0 6 * * *", () => {
    console.log("Running daily weather update...");
    updateWeatherForAllFields();
});
async function simulateSensorsForAllFields() {

    const [fields] = await db.promise().query("SELECT id FROM fields");

    for (let field of fields) {

        // 1️⃣ Get last moisture value
        const [lastReading] = await db.promise().query(`
            SELECT soil_moisture 
            FROM sensor_data 
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 1
        `, [field.id]);

        let moisture;

        if (lastReading.length === 0) {

            // First reading if no history
            moisture = Math.floor(Math.random() * (60 - 40 + 1)) + 40;

        } else {

            moisture = lastReading[0].soil_moisture;

            // 2️⃣ Small natural evaporation
            const evaporationLoss = Math.random() * 2; 
            moisture -= evaporationLoss;

            // 3️⃣ Get latest weather
            const [weatherRows] = await db.promise().query(`
                SELECT temperature, rainfall_mm
                FROM weather_data
                WHERE field_id = ?
                ORDER BY recorded_at DESC
                LIMIT 1
            `, [field.id]);

            if (weatherRows.length > 0) {

                const temperature = weatherRows[0].temperature;
                const rainfall = weatherRows[0].rainfall_mm;

                // Higher temperature = more moisture loss
                moisture -= (temperature - 25) * 0.05;

                // Rain increases moisture
                moisture += rainfall * 0.8;

            }

            // 4️⃣ Check if irrigation happened recently
            const [irrigation] = await db.promise().query(`
                SELECT status, water_amount
                FROM irrigation_logs
                WHERE field_id = ?
                ORDER BY decision_time DESC
                LIMIT 1
            `, [field.id]);

            if (irrigation.length > 0 && irrigation[0].status === "ON") {

                moisture += irrigation[0].water_amount / 100;

            }

        }

        // Clamp moisture between realistic limits
        moisture = Math.max(10, Math.min(90, moisture));

        await db.promise().query(
            "INSERT INTO sensor_data (field_id, soil_moisture) VALUES (?, ?)",
            [field.id, moisture]
        );

        console.log(`Simulated moisture for field ${field.id}: ${moisture.toFixed(2)}`);
    }

}
cron.schedule("0 * * * *", () => {

    console.log("Simulating soil moisture sensors...");
    simulateSensorsForAllFields();

});
app.get("/run-irrigation", async (req, res) => {
    try {

        const fieldId = req.query.field_id;

        if (!fieldId) {
            return res.status(400).json({ error: "field_id required" });
        }
const [lastDecision] = await db.promise().query(`
SELECT decision_time
FROM irrigation_logs
WHERE field_id = ?
ORDER BY decision_time DESC
LIMIT 1
`, [fieldId]);

if (lastDecision.length > 0) {

    const lastTime = new Date(lastDecision[0].decision_time);
    const now = new Date();

    const diffMinutes = (now - lastTime) / 60000;

    if (diffMinutes < 60) {
        return res.json({
            message: "Irrigation already checked recently"
        });
    }

}
        // 1️⃣ Get field + crop + soil data
        const [fieldRows] = await db.promise().query(`
            SELECT f.*, c.min_moisture, c.max_moisture, c.water_requirement_per_m2,
                   s.retention_factor
            FROM fields f
            JOIN crops c ON f.crop_id = c.id
            JOIN soil_types s ON f.soil_type_id = s.id
            WHERE f.id = ?
        `, [fieldId]);

        if (fieldRows.length === 0) {
            return res.status(404).json({ error: "Field not found" });
        }

        const field = fieldRows[0];

        const area = field.field_area;
        const minMoisture = field.min_moisture;
        const maxMoisture = field.max_moisture;
        const waterRequirement = field.water_requirement_per_m2;
        const soilFactor = field.retention_factor;

        // 2️⃣ Get last 2 moisture readings (for trend detection)

        const [moistureRows] = await db.promise().query(`
            SELECT soil_moisture, recorded_at
            FROM sensor_data
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 2
        `, [fieldId]);

        if (moistureRows.length === 0) {
            return res.status(400).json({ error: "No sensor data available" });
        }

        const soilMoisture = moistureRows[0].soil_moisture;

        let moistureDropRate = 0;

        if (moistureRows.length === 2) {
            const latest = moistureRows[0].soil_moisture;
            const previous = moistureRows[1].soil_moisture;

            moistureDropRate = previous - latest;
        }

        // 3️⃣ Get latest weather data

        const [weatherRows] = await db.promise().query(`
            SELECT *
            FROM weather_data
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 1
        `, [fieldId]);

        if (weatherRows.length === 0) {
            return res.status(400).json({ error: "No weather data available" });
        }

        const weather = weatherRows[0];

        const temperature = weather.temperature;
        const humidity = weather.humidity;
        const rainfall = weather.rainfall_mm;
        const windSpeed = weather.wind_speed;
        const rainPredicted = weather.rain_predicted;

        // 4️⃣ Base water calculation

        let waterAmount = waterRequirement * area * soilFactor;

        // 5️⃣ Temperature scaling

        const baseTemp = 25;

        if (temperature > baseTemp) {
            const tempDiff = temperature - baseTemp;
            const increaseSteps = tempDiff / 5;
            const multiplier = 1 + (increaseSteps * 0.10);

            waterAmount *= multiplier;
        }

        // 6️⃣ Humidity adjustment (high humidity = less evaporation)

        const humidityFactor = 1 - (humidity / 300);
        waterAmount *= humidityFactor;

        // 7️⃣ Wind effect (wind increases evaporation)

        const windMultiplier = 1 + (windSpeed / 100);
        waterAmount *= windMultiplier;

        // 8️⃣ Rainfall weighting

        if (rainfall > 0) {
            const rainReduction = Math.min(rainfall / 20, 0.7);
            waterAmount *= (1 - rainReduction);
        }

        // 9️⃣ Irrigation Decision Logic

        let irrigationStatus = "OFF";
        let reason = "";

        if (soilMoisture < minMoisture) {

            if (rainPredicted && rainfall > 5) {

                irrigationStatus = "OFF";
                reason = "Rain expected soon";

            } else {

                irrigationStatus = "ON";
                reason = "Soil moisture below crop requirement";

            }

        }

        // Moisture trend prediction

        else if (moistureDropRate > 5) {

            irrigationStatus = "ON";
            reason = "Soil moisture dropping rapidly";

        }

        else if (soilMoisture > maxMoisture) {

            irrigationStatus = "OFF";
            reason = "Soil already too wet";

        }

        else {

            irrigationStatus = "OFF";
            reason = "Moisture level optimal";

        }

        // 10️⃣ Save irrigation log

        await db.promise().query(`
            INSERT INTO irrigation_logs 
            (field_id, water_amount, status, reason)
            VALUES (?, ?, ?, ?)
        `, [fieldId, waterAmount, irrigationStatus, reason]);

        // 11️⃣ Return response

        res.json({

            field_id: fieldId,
            soil_moisture: soilMoisture,
            moisture_drop_rate: moistureDropRate,

            temperature,
            humidity,
            rainfall,
            windSpeed,

            irrigation_status: irrigationStatus,
            water_amount_liters: Math.round(waterAmount),

            reason

        });

    } catch (error) {
        console.error(error);
        res.status(500).send("Irrigation decision failed");
    }
});
async function runIrrigationForAllFields() {

    const [fields] = await db.promise().query("SELECT id FROM fields");

    for (let field of fields) {

        await axios.get(`http://localhost:3000/run-irrigation?field_id=${field.id}`);

        console.log(`Irrigation checked for field ${field.id}`);

    }

}
cron.schedule("0 */3 * * *", () => {

    console.log("Running automatic irrigation checks...");
    runIrrigationForAllFields();

});

// Manual irrigation control endpoints
app.post("/manual-irrigation", async (req, res) => {
    try {
        const { field_id, action, water_amount } = req.body;

        if (!field_id || !action) {
            return res.status(400).json({ error: "field_id and action required" });
        }

        if (!['start', 'stop'].includes(action)) {
            return res.status(400).json({ error: "action must be 'start' or 'stop'" });
        }

        let status, reason, amount = 0;

        if (action === 'start') {
            status = 'ON';
            reason = 'Manual irrigation started';
            amount = water_amount || 100; // default 100 liters if not specified
        } else {
            status = 'OFF';
            reason = 'Manual irrigation stopped';
        }

        await db.promise().query(`
            INSERT INTO irrigation_logs 
            (field_id, water_amount, status, reason)
            VALUES (?, ?, ?, ?)
        `, [field_id, amount, status, reason]);

        res.json({
            message: `Irrigation ${action}ed successfully`,
            status,
            reason,
            water_amount: amount
        });

    } catch (error) {
        console.error(error);
        res.status(500).send("Manual irrigation failed");
    }
});

// Add sensor data endpoint
app.post("/add-sensor-data", async (req, res) => {
    try {
        const { field_id, soil_moisture } = req.body;

        if (!field_id || soil_moisture === undefined) {
            return res.status(400).json({ error: "field_id and soil_moisture required" });
        }

        await db.promise().query(`
            INSERT INTO sensor_data (field_id, soil_moisture)
            VALUES (?, ?)
        `, [field_id, parseFloat(soil_moisture)]);

        res.json({ message: "Sensor data added successfully" });

    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to add sensor data");
    }
});

// Add weather data endpoint
app.post("/add-weather-data", async (req, res) => {
    try {
        const { field_id, temperature, humidity, rainfall_mm, wind_speed } = req.body;

        if (!field_id || temperature === undefined || humidity === undefined || rainfall_mm === undefined || wind_speed === undefined) {
            return res.status(400).json({ error: "All weather fields required" });
        }

        const rain_predicted = rainfall_mm > 0;

        await db.promise().query(`
            INSERT INTO weather_data (field_id, temperature, humidity, rain_predicted, rainfall_mm, wind_speed)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [field_id, parseFloat(temperature), parseFloat(humidity), rain_predicted, parseFloat(rainfall_mm), parseFloat(wind_speed)]);

        res.json({ message: "Weather data added successfully" });

    } catch (error) {
        console.error(error);
        res.status(500).send("Failed to add weather data");
    }
});

// Save user info endpoint
app.post("/save-user", async (req, res) => {
    try {
        const { name, email } = req.body;

        if (!name || !email) {
            return res.status(400).json({ error: "Name and email required" });
        }

        // Check if user already exists
        const [existingUser] = await db.promise().query(
            "SELECT id FROM users WHERE email = ?",
            [email]
        );

        let userId;
        if (existingUser.length > 0) {
            // Update existing user
            userId = existingUser[0].id;
            await db.promise().query(
                "UPDATE users SET name = ? WHERE email = ?",
                [name, email]
            );
            console.log(`User updated: ${userId} - ${email}`);
        } else {
            // Create new user with unique username based on timestamp
            const timestamp = Date.now();
            const username = email.split('@')[0] + "_" + timestamp;
            const password = "temp_" + timestamp; // Simple temp password
            
            const [result] = await db.promise().query(
                "INSERT INTO users (name, username, email, password) VALUES (?, ?, ?, ?)",
                [name, username, email, password]
            );
            userId = result.insertId;
            console.log(`User created: ${userId} - ${email}`);
        }

        res.json({ 
            message: "User saved successfully", 
            userId: userId,
            name: name,
            email: email
        });

    } catch (error) {
        console.error("User save error:", error);
        res.status(500).json({ error: "Failed to save user: " + error.message });
    }
});

// Get user fields endpoint
app.get("/user-fields", async (req, res) => {
    try {
        const userId = req.query.user_id;
        if (!userId) {
            return res.status(400).json({ error: "user_id required" });
        }

        const [fields] = await db.promise().query(`
            SELECT f.id,
                   f.field_area,
                   f.location,
                   f.latitude,
                   f.longitude,
                   c.name AS crop,
                   s.name AS soil_type,
                   c.min_moisture,
                   c.max_moisture
            FROM fields f
            JOIN crops c ON f.crop_id = c.id
            JOIN soil_types s ON f.soil_type_id = s.id
            WHERE f.user_id = ?
            ORDER BY f.created_at DESC
        `, [userId]);

        res.json(fields);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch user fields" });
    }
});

// Get field analytics endpoint
app.get("/field-analytics", async (req, res) => {
    try {
        const fieldId = req.query.field_id;
        const days = parseInt(req.query.days) || 7; // Default 7 days

        if (!fieldId) {
            return res.status(400).json({ error: "field_id required" });
        }

        // Total water used in last N days
        const [waterUsage] = await db.promise().query(`
            SELECT SUM(water_amount) AS total_water,
                   COUNT(*) AS irrigation_events,
                   AVG(water_amount) AS avg_water
            FROM irrigation_logs
            WHERE field_id = ? AND decision_time >= DATE_SUB(NOW(), INTERVAL ? DAY)
        `, [fieldId, days]);

        // Average moisture in last N days
        const [moistureStats] = await db.promise().query(`
            SELECT AVG(soil_moisture) AS avg_moisture,
                   MAX(soil_moisture) AS max_moisture,
                   MIN(soil_moisture) AS min_moisture
            FROM sensor_data
            WHERE field_id = ? AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
        `, [fieldId, days]);

        // Weather summary
        const [weatherStats] = await db.promise().query(`
            SELECT AVG(temperature) AS avg_temp,
                   MAX(temperature) AS max_temp,
                   MIN(temperature) AS min_temp,
                   SUM(rainfall_mm) AS total_rainfall,
                   AVG(humidity) AS avg_humidity
            FROM weather_data
            WHERE field_id = ? AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
        `, [fieldId, days]);

        res.json({
            period_days: days,
            water_usage: waterUsage[0],
            moisture: moistureStats[0],
            weather: weatherStats[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch analytics" });
    }
});

// Continuous monitoring endpoint
app.get("/system-health", async (req, res) => {
    try {
        // Get total fields, active users, total irrigation events
        const [stats] = await db.promise().query(`
            SELECT 
                (SELECT COUNT(*) FROM fields) AS total_fields,
                (SELECT COUNT(*) FROM users) AS total_users,
                (SELECT COUNT(*) FROM irrigation_logs) AS total_irrigations,
                (SELECT COUNT(*) FROM sensor_data) AS total_sensor_readings,
                (SELECT COUNT(*) FROM irrigation_logs WHERE status='ON') AS active_irrigations
        `);

        res.json({
            status: "System Healthy ✅",
            database_connection: true,
            timestamp: new Date(),
            statistics: stats[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "System health check failed", status: "Error" });
    }
});
