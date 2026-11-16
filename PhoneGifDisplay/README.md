# Phone-controlled OLED GIF display

Offline Wi-Fi upload and GIF playback for the Seeed XIAO ESP32-S3 on the XIAO Expansion Base v1.1. The screen is the base's built-in 128x64 SSD1306 OLED at I2C address 0x3C.

## Use from a phone

1. Power the XIAO through its USB-C port.
2. Join **CatDisplay** in the phone's Wi-Fi settings. The password appears on the OLED for eight seconds at startup. The configured password is in the local, untracked `secrets.h` file.
3. Stay connected when the phone warns that this network has no internet.
4. Open **http://192.168.4.1** in Safari or Chrome. Type `http://` explicitly if the browser tries HTTPS.
5. Choose a locally saved GIF. Adjust the brightness cutoff, dithering, inversion, or fit mode while watching the animated OLED preview.
6. Tap **Upload & play**. The XIAO validates and saves the converted GIF, then plays it repeatedly.

The page includes Play GIF, Pause, Pixel cat, and Show Wi-Fi info buttons. The last uploaded GIF survives power disconnection. Selecting Pixel cat also survives a restart; the GIF stays stored and can be resumed with Play GIF.

There is one saved GIF slot. The screen is monochrome, and photo details will be reduced substantially. Dithering often helps photographic GIFs. The site and all GIF conversion code are served by the XIAO; no app, internet, or cloud conversion service is needed. The webpage does not update the firmware itself.

## Limits

- Original upload: up to 10 MB and 1024x1024 pixels.
- Conversion: first 30 seconds or 300 frames, whichever comes first.
- Converted output: 128x64, black and white, up to 512 KB.
- Frame delays are limited to 40-10000 ms for responsive playback.
- Up to four connected Wi-Fi clients; one upload at a time.
- Phone Safari/Chrome are the intended browsers. Browser conversion and upload have been exercised in the desktop browser; an actual phone still needs a hands-on check.

## Compile and upload

Software versions used:

- Arduino IDE 2.3.11 / Arduino CLI 1.6.0
- esp32 by Espressif Systems 3.3.12
- Adafruit SSD1306 2.5.17, Adafruit GFX Library 1.13.0, Adafruit BusIO 1.17.4
- AnimatedGIF 2.2.0

WiFi, WebServer, LittleFS and Preferences come with the ESP32 core.

Copy `secrets.example.h` to `secrets.h`, then configure the access point name and a password of at least eight characters. The repository excludes `secrets.h`.

Open `PhoneGifDisplay.ino`. Select **XIAO_ESP32S3**, **PSRAM: OPI PSRAM**, the default **8 MB flash** partition scheme, and the current serial port. Upload the sketch. The generated `web_page.h` is checked in, so Node.js is unnecessary for firmware-only uploads. There is no separate filesystem image to upload. On first boot the firmware initializes its LittleFS partition; subsequent uploads and restarts preserve it.

```powershell
arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3:PSRAM=opi ./PhoneGifDisplay
arduino-cli upload --port COM3 --fqbn esp32:esp32:XIAO_ESP32S3:PSRAM=opi ./PhoneGifDisplay
```

## Rebuild the phone webpage

```powershell
cd PhoneGifDisplay/web
npm ci --ignore-scripts
npm run build
```

The build bundles gifuct-js and gifenc into `app.bundle.js` and embeds the complete offline page in `../web_page.h`. `preview.html` is a local preview file and is excluded from Git. Edit `app.js` and `index.html`, then rebuild before compiling firmware. Third-party browser library license notices are in `web/licenses`.

## Files and tests

- `cat_renderer.h`: built-in pixel cat, derived from the original `PixelCat` sketch.
- `assets/demo-cat.gif`: generated color cat fixture; `demo-oled.gif` is its browser-converted output.
- `assets/check-ur-lights-plz.gif`: captioned version of IMG_5896, preserving all 43 frames and their delays.
- `assets/check-ur-lights-plz-oled.gif`: captioned GIF laid out specifically for the OLED.
- `assets/check-ur-lights-plz-closeup-cat.gif`: the requested close-up white cat (IMG_5895) with the same caption; all 34 frames are preserved.
- `assets/check-ur-lights-plz-closeup-cat-oled.gif`: the current OLED version, with a separate text panel and dithering at brightness cutoff 170.
- `tests/originals`: the three supplied GIF test inputs.
- `tests/converted`: converted versions tested on the XIAO.
- `tests/screens`: actual OLED framebuffer captures, enlarged without smoothing.
- `tools/check-hardware.cjs`: verifies that pause holds the framebuffer, compares all 8192 OLED pixels with the converted GIF, and verifies that playback resumes.
- `tools/check-upload-errors.cjs`: verifies that invalid, unconverted, truncated, and oversized uploads are rejected while preserving the previous GIF.

Run hardware tests while the PC is connected to CatDisplay. Install the web dependencies first. Upload the corresponding GIF through the page before running its hardware comparison:

```powershell
node PhoneGifDisplay/tools/check-hardware.cjs PhoneGifDisplay/tests/converted/IMG_5895-oled.gif
node PhoneGifDisplay/tools/check-upload-errors.cjs
```

`GET /api/status` reports storage, OLED, playback, frame and loop status. `GET /screen.pbm` returns the current 128x64 framebuffer as a PBM image for diagnostics. `POST /api/control` accepts form field `action=play`, `pause`, `cat`, or `info`. `POST /api/upload` accepts a multipart `gif` file produced by the converter.

Do not expose this local device server to the internet. Configure a mounted car display while parked.

## Verified on 2026-11-16

All three supplied files were converted through the webpage served by the XIAO and uploaded to it. The final firmware was checked again with all three converted files:

| Input | Frames | Converted size | OLED pixel comparison | Pause/resume |
| --- | ---: | ---: | --- | --- |
| IMG_5895.gif (white cat close-up) | 34 | 18,583 bytes | exact match | passed |
| IMG_5894.gif (face) | 36 | 28,088 bytes | exact match | passed |
| IMG_5896.gif (darker cat clip) | 43 | 25,784 bytes | exact match | passed |

These conversions used dithering, fit-whole-image, and brightness cutoff 128 for the close-up and face, 80 for the darker clip. The separate captioned white-cat OLED GIF is 27,767 bytes and also passed the pixel comparison and pause/resume tests. It was left playing on the board.

Invalid signatures, unconverted oversized dimensions, truncated GIF data, and uploads over 512 KB were rejected while keeping the saved GIF. The Wi-Fi info screen restored the exact paused framebuffer after its timeout. A hardware reset preserved the saved GIF and resumed looping playback automatically.

Color caption regeneration, from the `PhoneGifDisplay` directory:

```powershell
node tools/caption-gif.cjs tests/originals/IMG_5895.gif check-ur-lights-plz-closeup-cat 170
```
