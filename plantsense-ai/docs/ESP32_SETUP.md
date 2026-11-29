# ESP32 setup (STATUS: untested on real hardware)

## Wiring (ESP32 DevKit V1, all sensors on **3V3**)
| Sensor | Sensor pin | ESP32 pin | Notes |
|---|---|---|---|
| DHT22 | VCC / DATA / GND | 3V3 / **GPIO4** / GND | 10 kΩ pull-up DATA→3V3 if using a bare sensor (modules include it) |
| Capacitive soil sensor | VCC / AOUT / GND | 3V3 / **GPIO34** / GND | GPIO34 is input-only, ADC1 |
| LDR (module with AO) | VCC / AO / GND | 3V3 / **GPIO35** / GND | Or LDR + 10 kΩ divider; GPIO35 is input-only, ADC1 |

Why these pins: GPIO32–39 are **ADC1**; ADC2 pins cannot be read while Wi-Fi is active. GPIO34/35 are input-only, which is fine for sensors. **Never feed more than 3.3 V into an ADC pin.** Verify the pinout of *your* board variant before wiring.

## Steps
1. Install Arduino IDE + "esp32" board package; select *ESP32 Dev Module*.
2. Library Manager: install **DHT sensor library** (Adafruit) and **Adafruit Unified Sensor**.
3. Copy `secrets.h.example` → `secrets.h`; set Wi-Fi, `SERVER_URL` (`http://<PC-LAN-IP>:8000/api/sensors/readings`, find IP with `ipconfig`) and `DEVICE_ID`. Never commit `secrets.h`.
4. Allow inbound TCP 8000 in Windows Firewall; run the backend with `.\run_backend.ps1` (it listens on all interfaces).
5. Upload; open Serial Monitor at 115200 baud. The dashboard shows *Online* after the first accepted reading.

## Calibration
- **Soil:** read the raw ADC with the sensor dry in air → `SOIL_RAW_DRY`; submerged to the marked line in water → `SOIL_RAW_WET`. (Raw values print if you add `Serial.println(readAvg(SOIL_PIN));`.) Output is a relative 0–100 % scale, not a lab-grade volumetric measurement; re-calibrate per soil type.
- **Light:** raw ADC in darkness → `LDR_RAW_DARK`; in bright light → `LDR_RAW_BRIGHT`. Output is a **relative index 0–100**, not lux. Swap the two constants if your divider is wired the other way.
- **DHT22:** quoted ±0.5 °C; compare with a reference thermometer.

## Payload sent
```json
{"device_id":"esp32-field-01","source":"ESP32","soil_moisture":41.2,"temperature":27.4,"humidity":58.1,"light_intensity":63.0,"metadata":{"rssi":-61,"uptime_s":3600,"fw":"0.1.0"}}
```
Server replies `201`; `422` means values were rejected (the firmware does not retry on 422). The firmware retries other failures 3× with backoff and skips a cycle if the DHT22 returns NaN.

## Validation checklist (mark when done)
- [ ] Wiring checked  - [ ] Calibration constants measured  - [ ] 24 h stable run  - [ ] Readings compared with reference instruments
