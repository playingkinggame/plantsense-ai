"""Single source of truth for feature/class names, units and bounds."""
FEATURES = ["soil_moisture", "temperature", "humidity", "light_intensity"]
CLASSES = ["Healthy", "Water Stress", "Heat Stress"]

# Physically plausible bounds used by BOTH the API and dataset validation.
# light_intensity is a RELATIVE light index (0-100 % of the calibrated sensor range),
# not lux. Convert raw LDR ADC values to this index in firmware (see calibration docs).
BOUNDS = {
    "soil_moisture": (0.0, 100.0),
    "temperature": (-10.0, 60.0),
    "humidity": (0.0, 100.0),
    "light_intensity": (0.0, 100.0),
}
UNITS = {"soil_moisture": "%", "temperature": "°C", "humidity": "%", "light_intensity": "% (relative)"}
SOURCES = ["MANUAL", "ESP32", "SIMULATION", "UPLOAD"]
