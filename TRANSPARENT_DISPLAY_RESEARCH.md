# Two-AA and transparent-display feasibility

Research checked 2026-11-16.

Two AA cells can power a modest ESP32/display prototype through a suitable regulated boost supply, but battery life requires measuring the complete load. Do not connect the AA holder to the XIAO lithium battery charging connector. Wi-Fi should only be enabled for uploads to reduce consumption; this requires firmware changes.

GIFGO claims a 160 x 120 mm flexible transparent full-color display powered by two AA cells. Its listing does not establish pixel resolution, brightness, runtime, or a documented ESP32 interface. We have not verified a standalone matching module or its real-world performance through tint. Do not purchase a bare panel assuming compatibility.

A documented hobby option is Waveshare SKU22545: 1.51-inch transparent OLED, 128x64, light-blue monochrome, SPI/I2C, advertised $19.99. It is far smaller than the intended car sign and is not a matching flexible full-color panel.

A 15 W matrix would require about 6.9 A from a 2.4 V pack at assumed 90% conversion efficiency (15 / (2.4 * 0.9)). That is a full-load illustration, not a measured consumption or runtime prediction. Two AA cells are not a practical default power source for that design.

Sources:
- https://gifgo.shop/products/gifgo%E2%84%A2-animated-car-window-sticker
- https://www.waveshare.com/product/1.51inch-transparent-oled.htm
- https://documentation.espressif.com/esp32_s3_datasheet_en.pdf

Decision: retain two-AA power as a small-prototype option; defer the phone-sized transparent flexible build until an actual panel with electrical/interface documentation and power data is identified.
