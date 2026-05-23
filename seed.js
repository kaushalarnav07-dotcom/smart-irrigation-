const mysql = require('mysql2');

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
    seedData();
});

function seedData() {
    // First, ensure a user exists
    db.query(`
        INSERT IGNORE INTO users (name, username, email, password)
        VALUES ('Demo User', 'demo_user', 'demo@smart-irrigation.com', 'demo123')
    `, (err) => {
        if (err) {
            console.error("Insert user failed:", err);
        } else {
            console.log("Demo user ensured ✅");
        }
    });

    // Insert sample field
    db.query(`
        INSERT INTO fields (user_id, crop_id, soil_type_id, field_area, location, latitude, longitude)
        VALUES (1, 1, 4, 1000, 'Test Field', 28.6139, 77.2090)
        ON DUPLICATE KEY UPDATE id=id
    `, (err, result) => {
        if (err) {
            console.error("Insert field failed:", err);
        } else {
            console.log("Sample field inserted ✅");
        }
    });

    // Insert sample sensor data
    for (let i = 0; i < 10; i++) {
        const moisture = Math.floor(Math.random() * 40) + 30; // 30-70%
        db.query(`
            INSERT INTO sensor_data (field_id, soil_moisture)
            VALUES (1, ?)
        `, [moisture], (err) => {
            if (err) console.error("Insert sensor data failed:", err);
        });
    }

    // Insert sample weather data
    db.query(`
        INSERT INTO weather_data (field_id, temperature, humidity, rain_predicted, rainfall_mm, wind_speed)
        VALUES (1, 25, 60, false, 0, 5)
        ON DUPLICATE KEY UPDATE id=id
    `, (err) => {
        if (err) console.error("Insert weather failed:", err);
        else console.log("Sample weather data inserted ✅");
    });

    // Insert sample irrigation log
    db.query(`
        INSERT INTO irrigation_logs (field_id, water_amount, status, reason)
        VALUES (1, 0, 'OFF', 'System initialized')
    `, (err) => {
        if (err) console.error("Insert irrigation log failed:", err);
        else console.log("Sample irrigation log inserted ✅");
    });

setTimeout(() => {
    console.log("Sample data insertion complete!");
    db.end();
}, 2000);
}