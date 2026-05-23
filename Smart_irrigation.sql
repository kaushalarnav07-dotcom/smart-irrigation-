CREATE DATABASE IF NOT EXISTS smart_irrigation;
USE smart_irrigation;

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Crops
CREATE TABLE IF NOT EXISTS crops (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    min_moisture DOUBLE NOT NULL,
    max_moisture DOUBLE NOT NULL,
    water_requirement_per_m2 DOUBLE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Soil Types
CREATE TABLE IF NOT EXISTS soil_types (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    retention_factor DOUBLE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Fields (depends on users, crops, soil_types)
CREATE TABLE IF NOT EXISTS fields (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    crop_id INT NOT NULL,
    soil_type_id INT NOT NULL,
    field_area DOUBLE NOT NULL,
    location VARCHAR(150),
    latitude DOUBLE,
    longitude DOUBLE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (crop_id) REFERENCES crops(id),
    FOREIGN KEY (soil_type_id) REFERENCES soil_types(id)
);

-- 5. Sensor Data (depends on fields)
CREATE TABLE IF NOT EXISTS sensor_data (
    id INT AUTO_INCREMENT PRIMARY KEY,
    field_id INT NOT NULL,
    soil_moisture DOUBLE NOT NULL,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (field_id) REFERENCES fields(id) ON DELETE CASCADE
);

-- 6. Weather Data (depends on fields)
CREATE TABLE IF NOT EXISTS weather_data (
    id INT AUTO_INCREMENT PRIMARY KEY,
    field_id INT NOT NULL,
    temperature DOUBLE NOT NULL,
    humidity DOUBLE NOT NULL,
    rain_predicted BOOLEAN NOT NULL,
    rainfall_mm DOUBLE DEFAULT 0,
    wind_speed DOUBLE DEFAULT 0,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (field_id) REFERENCES fields(id) ON DELETE CASCADE
);

-- 7. Irrigation Logs (depends on fields)
CREATE TABLE IF NOT EXISTS irrigation_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    field_id INT NOT NULL,
    water_amount DOUBLE NOT NULL,
    status ENUM('ON', 'OFF') NOT NULL,
    reason VARCHAR(255),
    decision_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (field_id) REFERENCES fields(id) ON DELETE CASCADE
);

-- =============================================
-- SEED DATA
-- =============================================

-- Crops
INSERT IGNORE INTO crops (name, min_moisture, max_moisture, water_requirement_per_m2) VALUES
('Rice', 60, 80, 10.0),
('Wheat', 40, 60, 4.5),
('Maize', 40, 60, 5.5),
('Barley', 35, 55, 4.0),
('Sorghum', 35, 55, 5.0),
('Pearl Millet', 30, 50, 3.5),
('Finger Millet', 35, 55, 4.0),
('Soybean', 40, 60, 5.0),
('Groundnut', 40, 60, 5.0),
('Mustard', 35, 55, 3.5),
('Sunflower', 40, 60, 5.5),
('Cotton', 45, 65, 6.5),
('Sugarcane', 60, 80, 8.0),
('Potato', 50, 70, 5.0),
('Onion', 50, 70, 5.5),
('Tomato', 50, 70, 6.0),
('Chilli', 45, 65, 5.5),
('Cabbage', 50, 70, 5.0),
('Cauliflower', 50, 70, 5.0),
('Peas', 40, 60, 4.0),
('Lentil', 35, 55, 3.5),
('Chickpea', 30, 50, 3.5),
('Pigeon Pea', 35, 55, 4.5),
('Black Gram', 35, 55, 3.5),
('Green Gram', 35, 55, 3.0),
('Banana', 60, 80, 7.0),
('Mango', 50, 70, 4.0),
('Grapes', 50, 70, 5.5),
('Pomegranate', 45, 65, 4.5),
('Guava', 45, 65, 4.0),
('Papaya', 55, 75, 6.0),
('Watermelon', 45, 65, 4.5),
('Muskmelon', 45, 65, 4.0),
('Cucumber', 50, 70, 4.5),
('Brinjal', 50, 70, 5.5),
('Okra', 45, 65, 5.0),
('Spinach', 55, 75, 3.0),
('Carrot', 45, 65, 4.0),
('Radish', 50, 70, 3.5),
('Turmeric', 55, 75, 5.5),
('Ginger', 55, 75, 5.0),
('Jute', 50, 70, 6.0);

-- Soil Types
INSERT IGNORE INTO soil_types (name, retention_factor) VALUES
('Sand', 0.40),
('Loamy Sand', 0.55),
('Sandy Loam', 0.75),
('Loam', 1.00),
('Silt Loam', 1.10),
('Silt', 1.15),
('Sandy Clay Loam', 0.90),
('Clay Loam', 1.20),
('Silty Clay Loam', 1.25),
('Sandy Clay', 1.05),
('Silty Clay', 1.30),
('Clay', 1.35),
('Peaty Soil', 1.50),
('Chalky Soil', 0.65),
('Alluvial Soil', 1.10),
('Black Soil (Regur)', 1.30),
('Red Soil', 0.80),
('Laterite Soil', 0.70);

-- Seed User
INSERT IGNORE INTO users (name, username, email, password)
VALUES ('Test User', 'testuser', 'test@example.com', 'password');

-- Seed Field (user_id=1, crop=Wheat id=2, soil=Loam id=4)
INSERT IGNORE INTO fields (id, user_id, crop_id, soil_type_id, field_area, location, latitude, longitude)
VALUES (1, 1, 2, 4, 1000, 'Test Field', 28.6139, 77.2090);

-- Seed Weather Data
INSERT IGNORE INTO weather_data (field_id, temperature, humidity, rain_predicted, rainfall_mm, wind_speed)
VALUES (1, 25, 60, false, 0, 5);

-- Seed Sensor Data (10 readings)
INSERT INTO sensor_data (field_id, soil_moisture) VALUES (1, 55), (1, 52), (1, 48), (1, 51), (1, 49),
(1, 46), (1, 53), (1, 58), (1, 44), (1, 47);

-- Seed Irrigation Log
INSERT INTO irrigation_logs (field_id, water_amount, status, reason)
VALUES (1, 0, 'OFF', 'System initialized');