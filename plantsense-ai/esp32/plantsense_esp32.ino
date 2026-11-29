/*
  PlantSense AI - ESP32 node  (STATUS: UNTESTED ON REAL HARDWARE)
  Reads soil moisture, DHT22 temp/humidity and an LDR, then POSTs JSON to the backend.

  Board: ESP32 DevKit V1 (30/38-pin). Library needed: "DHT sensor library" by Adafruit (+ Adafruit Unified Sensor).
  Pins (all on ADC1, because ADC2 cannot be used while Wi-Fi is on):
      DHT22 DATA   -> GPIO4   (add 10k pull-up to 3V3 if you use a bare sensor, not a module)
      Soil sensor  -> GPIO34  (input only, analog)
      LDR divider  -> GPIO35  (input only, analog)
  Power every sensor from 3V3 (NOT 5V: ESP32 ADC pins tolerate max 3.3 V).
*/
#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>
#include "secrets.h"

#define DHT_PIN 4
#define SOIL_PIN 34
#define LDR_PIN 35

// ---- Calibration constants: MEASURE THESE for your own sensors (see docs/ESP32_SETUP.md) ----
const int SOIL_RAW_DRY = 3300;   // ADC value with sensor in open air (dry)
const int SOIL_RAW_WET = 1400;   // ADC value with sensor in water up to the line (wet)
const int LDR_RAW_DARK = 3900;   // ADC value in darkness   (with LDR on the upper leg of the divider, dark = HIGH)
const int LDR_RAW_BRIGHT = 300;  // ADC value in bright light
// Light is reported as a RELATIVE index 0-100 (not lux).

const unsigned long SEND_INTERVAL_MS = 5UL * 60UL * 1000UL;  // 5 minutes
const int MAX_RETRIES = 3;

DHT dht(DHT_PIN, DHT22);
unsigned long lastSend = 0;
unsigned long okCount = 0, failCount = 0;

float mapClamped(int raw, int a, int b) {
  float pct = 100.0f * (raw - a) / (float)(b - a);
  return constrain(pct, 0.0f, 100.0f);
}

int readAvg(int pin) {  // average 16 samples to reduce ADC noise
  long sum = 0;
  for (int i = 0; i < 16; i++) { sum += analogRead(pin); delay(5); }
  return (int)(sum / 16);
}

bool connectWifi(unsigned long timeoutMs = 20000) {
  if (WiFi.status() == WL_CONNECTED) return true;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to Wi-Fi");
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < timeoutMs) { delay(500); Serial.print("."); }
  Serial.println(WiFi.status() == WL_CONNECTED ? " connected" : " FAILED");
  return WiFi.status() == WL_CONNECTED;
}

bool sendReading(float soil, float temp, float hum, float light) {
  char body[256];
  snprintf(body, sizeof(body),
    "{\"device_id\":\"%s\",\"source\":\"ESP32\",\"soil_moisture\":%.1f,\"temperature\":%.1f,"
    "\"humidity\":%.1f,\"light_intensity\":%.1f,\"metadata\":{\"rssi\":%d,\"uptime_s\":%lu,\"fw\":\"0.1.0\"}}",
    DEVICE_ID, soil, temp, hum, light, WiFi.RSSI(), millis() / 1000UL);
  for (int attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    if (!connectWifi()) { delay(2000 * attempt); continue; }
    HTTPClient http;
    http.begin(SERVER_URL);
    http.addHeader("Content-Type", "application/json");
    http.setTimeout(8000);
    int code = http.POST((uint8_t*)body, strlen(body));
    http.end();
    if (code == 201) return true;
    Serial.printf("POST failed (attempt %d): HTTP %d\n", attempt, code);
    if (code == 422) return false;  // server rejected the values; retrying will not help
    delay(2000 * attempt);          // simple backoff
  }
  return false;
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  dht.begin();
  connectWifi();
  lastSend = millis() - SEND_INTERVAL_MS;  // send once at start
}

void loop() {
  if (millis() - lastSend >= SEND_INTERVAL_MS) {
    lastSend = millis();
    float t = dht.readTemperature(), h = dht.readHumidity();
    if (isnan(t) || isnan(h)) {
      Serial.println("DHT22 read failed - skipping this cycle (check wiring)");
      failCount++;
    } else {
      float soil = mapClamped(readAvg(SOIL_PIN), SOIL_RAW_DRY, SOIL_RAW_WET);
      float light = mapClamped(readAvg(LDR_PIN), LDR_RAW_DARK, LDR_RAW_BRIGHT);
      bool ok = sendReading(soil, t, h, light);
      ok ? okCount++ : failCount++;
      Serial.printf("soil=%.1f%% temp=%.1fC hum=%.1f%% light=%.1f | sent=%s | ok=%lu fail=%lu\n",
                    soil, t, h, light, ok ? "yes" : "NO", okCount, failCount);
    }
  }
  delay(200);
}
