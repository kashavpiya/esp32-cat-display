# ESP32 Cat Display

A small animated OLED cat on a Seeed Studio XIAO ESP32-S3 with the XIAO Expansion Base v1.1. This is the prototype for a larger car-window GIF display.

**Current firmware: [PhoneGifDisplay](PhoneGifDisplay/README.md)** adds offline phone uploads, animated monochrome previews, persistent GIF storage, and playback controls. The original sketches below are kept as working starting points.

## Hardware

- Seeed Studio XIAO ESP32-S3
- Seeed Studio XIAO Expansion Base v1.1
- Built-in 128x64 monochrome SSD1306 OLED, I2C address `0x3C`
- USB-C data cable

The expansion base connects the OLED to the XIAO's default SDA and SCL pins. No extra screen wiring is needed.

## Software

Installed and tested with:

- Arduino IDE 2.3.11
- Espressif Arduino ESP32 core 3.3.12
- Adafruit SSD1306 2.5.17
- Adafruit GFX Library 1.13.0
- Adafruit BusIO 1.17.4

In Arduino IDE Preferences, add this Boards Manager URL:

`https://espressif.github.io/arduino-esp32/package_esp32_index.json`

Install **esp32 by Espressif Systems** in Boards Manager and **Adafruit SSD1306** with its dependencies in Library Manager.

## Sketches

- `XiaoOledTest/XiaoOledTest.ino`: HELLO text and a moving dot. Uploaded successfully; the display was confirmed working.
- `PixelCat/PixelCat.ino`: a pixel cat that blinks, bobs, swishes its tail, and shows a floating heart. All graphics are drawn in code; no image assets or SD card are required. Compiled and uploaded to the XIAO successfully; flash data verification passed. Physical animation appearance still needs user confirmation.

Open the desired `.ino` file. Select board **XIAO_ESP32S3** and the connected USB serial port (currently COM3 on the development PC), then click Upload.

With Arduino CLI:

```powershell
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3 ./PixelCat
arduino-cli upload --port COM3 --fqbn esp32:esp32:XIAO_ESP32S3 ./PixelCat
```

## Display plans

The onboard OLED is a desk prototype. A phone-sized color version will need a larger compatible display, suitable power, and a secure enclosure and mount. Daylight visibility through the car window needs testing.

## Development

Keep sketches, setup notes, and relevant assets here as the project develops. Build products, downloaded tools, credentials, and device backups are excluded.

## License

Licensed under the [MIT License](LICENSE). Third-party web library licenses are included in `PhoneGifDisplay/web/licenses/`.
