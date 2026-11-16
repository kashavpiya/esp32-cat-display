#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);
bool ready = false;

// Each character is one chunky, two-by-two OLED pixel.
const char *cat[] = {
  "  ##          ##  ",
  "  ###        ###  ",
  "  ####      ####  ",
  "  ## ######## ##  ",
  "  ##############  ",
  " ################ ",
  " ################ ",
  " ################ ",
  " ################ ",
  " ################ ",
  "  ##############  ",
  "   ############   ",
  "     ########     ",
  "    ##########    ",
  "   ############   ",
  "   ############   ",
  "   ############   ",
  "   ############   ",
  "   ############   ",
  "  ##############  ",
  "  ######  ######  ",
  "  ######  ######  "
};

void block(int x, int y, uint16_t color = SSD1306_WHITE) {
  display.fillRect(x, y, 2, 2, color);
}

void drawCat(uint32_t tick) {
  const int x = 44;
  const int y = 10 + ((tick % 12 < 6) ? 0 : 2);
  display.clearDisplay();

  // A stepped tail swishes behind the cat.
  int tip = (tick / 3) % 4;
  int tailX[] = {82, 84, 86, 84};
  display.fillRect(74, y + 32, 10, 6, SSD1306_WHITE);
  display.fillRect(80, y + 24, 6, 12, SSD1306_WHITE);
  display.fillRect(tailX[tip], y + 18, 4, 10, SSD1306_WHITE);

  for (int row = 0; row < 22; ++row) {
    for (int col = 0; cat[row][col] != '\0'; ++col) {
      if (cat[row][col] == '#') block(x + col * 2, y + row * 2);
    }
  }

  // Blink for two frames every few seconds.
  bool blink = tick % 40 >= 37;
  for (int eyeX : {x + 10, x + 24}) {
    display.fillRect(eyeX, y + 12, 4, blink ? 2 : 6, SSD1306_BLACK);
    if (!blink) block(eyeX, y + 12, SSD1306_WHITE);
  }
  block(x + 17, y + 19, SSD1306_BLACK);
  block(x + 15, y + 22, SSD1306_BLACK);
  block(x + 19, y + 22, SSD1306_BLACK);
  // Whiskers and little paws.
  display.drawFastHLine(x - 4, y + 18, 10, SSD1306_WHITE);
  display.drawFastHLine(x - 2, y + 22, 8, SSD1306_WHITE);
  display.drawFastHLine(x + 30, y + 18, 10, SSD1306_WHITE);
  display.drawFastHLine(x + 30, y + 22, 8, SSD1306_WHITE);
  display.drawFastVLine(x + 10, y + 38, 4, SSD1306_BLACK);
  display.drawFastVLine(x + 24, y + 38, 4, SSD1306_BLACK);

  // A floating pixel heart appears when the cat meows.
  if (tick % 60 < 16) {
    const int hx = 99, hy = 14 - (tick % 16) / 4 * 2;
    display.fillRect(hx, hy, 4, 4, SSD1306_WHITE);
    display.fillRect(hx + 6, hy, 4, 4, SSD1306_WHITE);
    display.fillRect(hx, hy + 4, 10, 2, SSD1306_WHITE);
    display.fillRect(hx + 2, hy + 6, 6, 2, SSD1306_WHITE);
    block(hx + 4, hy + 8);
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(2, 5);
    display.print("meow!");
  }
  display.display();
}

void setup() {
  Serial.begin(115200);
  Wire.begin(SDA, SCL);
  ready = display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  if (ready) {
    display.clearDisplay();
    display.display();
    Serial.println("Pixel cat ready");
  } else Serial.println("OLED initialization failed");
}

void loop() {
  if (!ready) { delay(1000); return; }
  drawCat(millis() / 120);
  delay(35);
}
