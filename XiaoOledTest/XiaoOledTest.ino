#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 64, &Wire, -1);
bool ready = false;
void setup() {
  Serial.begin(115200);
  Wire.begin(SDA, SCL);
  ready = display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  if (!ready) { Serial.println("OLED initialization failed"); return; }
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(2);
  display.setCursor(4, 4);
  display.println("HELLO!");
  display.setTextSize(1);
  display.println("XIAO OLED test");
  display.display();
  Serial.println("OLED test started");
}
void loop() {
  if (!ready) { delay(1000); return; }
  display.fillRect(0, 40, 128, 24, SSD1306_BLACK);
  int x = (millis() / 30) % 116;
  display.fillCircle(x + 6, 52, 5, SSD1306_WHITE);
  display.display();
  delay(30);
}
