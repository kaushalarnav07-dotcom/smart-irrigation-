const cron = require("node-cron");
const mysql = require("mysql2");

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "mysql",
    database: "smart_irrigation"
});

db.connect((err) => {
    if (err) {
        console.error("Database connection failed:", err);
        return;
    }
    console.log("Connected to MySQL Database ✅");
});
const express = require("express");

const app = express();
const PORT = 3000;

app.get("/", (req, res) => {
    res.send("Smart Irrigation Backend Running 🌱");
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
const axios = require("axios");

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

        if (!geoResponse.data.results) {
            return res.status(404).json({ error: "Location not found" });
        }

        const latitude = geoResponse.data.results[0].latitude;
        const longitude = geoResponse.data.results[0].longitude;

        // 💾 Store in database
db.query(
  "INSERT INTO fields (user_id, crop_id, soil_type_id, field_area, location, latitude, longitude) VALUES (?, ?, ?, ?, ?, ?, ?)",
  [user_id, crop_id, soil_type_id, field_area, location, latitude, longitude],
  (err, result) => {
      if (err) {
          console.error(err);
          return res.status(500).send("Insert failed");
      }

      res.json({
          message: "Field added successfully ✅",
          latitude,
          longitude
      });
  }
);

    } catch (error) {
        console.error(error);
        res.status(500).send("Something went wrong");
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

        // 🔎 Get field from DB
        db.query("SELECT * FROM fields WHERE id = ?", [fieldId], async (err, results) => {
            if (err || results.length === 0) {
                return res.status(404).json({ error: "Field not found" });
            }

            const { latitude, longitude } = results[0];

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

            // 💾 Insert weather data
            db.query(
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
        });

    } catch (error) {
        console.error(error);
        res.status(500).send("Error fetching weather");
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

        // Field info
        const [fields] = await db.promise().query(`
            SELECT f.id, f.field_area, f.location, c.name AS crop, s.name AS soil_type
            FROM fields f
            JOIN crops c ON f.crop_id = c.id
            JOIN soil_types s ON f.soil_type_id = s.id
            WHERE f.id = ?
        `, [fieldId]);
        if (fields.length === 0) return res.status(404).json({ error: "Field not found" });

        // Latest weather
        const [weatherRows] = await db.promise().query(`
            SELECT temperature, humidity, rainfall_mm, wind_speed, rain_predicted, recorded_at
            FROM weather_data
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 1
        `, [fieldId]);

        // Latest moisture
        const [moistureRows] = await db.promise().query(`
            SELECT soil_moisture, recorded_at
            FROM sensor_data
            WHERE field_id = ?
            ORDER BY recorded_at DESC
            LIMIT 1
        `, [fieldId]);

        // Last irrigation
        const [lastIrrigation] = await db.promise().query(`
            SELECT water_amount, status, reason, decision_time
            FROM irrigation_logs
            WHERE field_id = ?
            ORDER BY decision_time DESC
            LIMIT 1
        `, [fieldId]);

        res.json({
            field: fields[0],
            latest_weather: weatherRows[0] || null,
            latest_moisture: moistureRows[0] || null,
            last_irrigation: lastIrrigation[0] || null
        });

    } catch (error) {
        console.error(error);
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
