#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <WiFi.h>
#include <WebServer.h>
#include <LittleFS.h>
#include <Preferences.h>
#include <AnimatedGIF.h>
#include "secrets.h"
#include "web_page.h"

Adafruit_SSD1306 display(128, 64, &Wire, -1);
#include "cat_renderer.h"

WebServer server(80);
Preferences settings;
AnimatedGIF gif;
constexpr size_t MAX_GIF = 512 * 1024;
uint8_t *gifData = nullptr;
size_t gifBytes = 0;
bool oledReady = false, storageReady = false, gifOpen = false, paused = false;
bool showingGif = false, validating = false, frameValid = true;
uint32_t nextFrame = 0, infoUntil = 0, shownFrames = 0, loops = 0;
uint8_t screenBeforeInfo[1024];
bool resetNextFrame = false;
File incoming;
bool uploading = false;
size_t received = 0;
String uploadError;

void closePlayer() { if (gifOpen) gif.close(); gifOpen = false; }

void gifDraw(GIFDRAW *d) {
  // The phone converter produces complete opaque frames. Reject other layouts
  // rather than accepting GIF disposal modes this small renderer cannot honor.
  if (d->iX != 0 || d->iY != 0 || d->iWidth != 128 || d->iHeight != 64 || d->ucHasTransparency) {
    frameValid = false; return;
  }
  if (validating || !oledReady || d->y < 0 || d->y >= 64) return;
  for (int x = 0; x < 128; ++x) {
    uint16_t c = d->pPalette[d->pPixels[x]];
    int r = ((c >> 11) & 31) * 255 / 31;
    int g = ((c >> 5) & 63) * 255 / 63;
    int b = (c & 31) * 255 / 31;
    display.drawPixel(x, d->y, (r * 299 + g * 587 + b * 114 >= 128000) ? SSD1306_WHITE : SSD1306_BLACK);
  }
}

bool startPlayer() {
  closePlayer();
  if (!gifData || !gifBytes) return false;
  gif.begin(LITTLE_ENDIAN_PIXELS);
  gifOpen = gif.open(gifData, gifBytes, gifDraw);
  resetNextFrame = false; nextFrame = millis(); frameValid = true;
  if (oledReady) display.clearDisplay();
  return gifOpen;
}

bool validContainer(const uint8_t *data, size_t length) {
  if(length<14 || (memcmp(data,"GIF89a",6) && memcmp(data,"GIF87a",6)))return false;
  size_t pos=13;int frames=0;
  if(data[10]&0x80)pos+=3*(2<<(data[10]&7));
  auto skipBlocks=[&](){
    while(pos<length){size_t n=data[pos++];if(n==0)return true;if(n>length-pos)return false;pos+=n;}
    return false;
  };
  while(pos<length){
    uint8_t block=data[pos++];
    if(block==0x3b)return frames>0 && frames<=300 && pos==length;
    if(block==0x21){if(pos>=length)return false;pos++;if(!skipBlocks())return false;}
    else if(block==0x2c){
      if(pos+9>length)return false;
      uint8_t flags=data[pos+8];pos+=9;
      if(flags&0x80)pos+=3*(2<<(flags&7));
      if(pos>=length || data[pos]<2 || data[pos]>8)return false;
      pos++;if(!skipBlocks())return false;
      if(++frames>300)return false;
    }else return false;
  }
  return false;
}

bool validateGIF(uint8_t *data, size_t length) {
  if (length < 14 || data[length - 1] != 0x3b ||
      (memcmp(data, "GIF89a", 6) && memcmp(data, "GIF87a", 6))) return false;
  if(!validContainer(data,length))return false;
  // Inspect dimensions before allowing the decoder to touch the file.
  if ((data[6] | data[7] << 8) != 128 || (data[8] | data[9] << 8) != 64) return false;
  closePlayer(); gif.begin(LITTLE_ENDIAN_PIXELS);
  if (!gif.open(data, length, gifDraw)) return false;
  validating = true; frameValid = true;
  bool valid = false; int count = 0;
  for (; count <= 300; ++count) {
    int wait = 0;
    int rc = gif.playFrame(false, &wait);
    if (rc < 0 || !frameValid) break;
    if (rc == 0) { valid = count < 300 && gif.getLastError() == GIF_SUCCESS; break; }
    yield();
  }
  gif.close(); validating = false;
  return valid;
}

uint8_t *readGIF(const char *path, size_t &length) {
  File f = LittleFS.open(path, "r");
  if (!f || f.size() < 14 || f.size() > MAX_GIF) { length = 0; return nullptr; }
  length = f.size();
  uint8_t *data = (uint8_t *)ps_malloc(length);
  if (!data) data = (uint8_t *)malloc(length);
  if (!data) { length = 0; return nullptr; }
  if (f.read(data, length) != length) { free(data); length = 0; return nullptr; }
  return data;
}

void showInfo() {
  if (!oledReady) return;
  display.clearDisplay(); display.setTextSize(1); display.setTextColor(SSD1306_WHITE);
  display.setCursor(0,0); display.println("CAT DISPLAY / Wi-Fi");
  display.println(DISPLAY_AP_SSID); display.println(DISPLAY_AP_PASSWORD);
  display.println(); display.println("http://192.168.4.1");
  display.println(storageReady ? "Open on your phone" : "Storage error"); display.display();
}

void sendError(int code, const String &error) {
  // Only fixed internal error strings are used here.
  server.send(code, "application/json", String("{\"error\":\"") + error + "\"}");
}

void finishUpload() {
  if (incoming) incoming.close();
  uploading = false;
  if (uploadError.isEmpty() && received < 14) uploadError = "No GIF file received.";
  size_t candidateBytes = 0;
  uint8_t *candidate = nullptr;
  if (uploadError.isEmpty()) {
    candidate = readGIF("/incoming.gif", candidateBytes);
    if (!candidate) uploadError = "Could not read the upload. Try a smaller GIF.";
    else if (!validateGIF(candidate, candidateBytes)) uploadError = "Invalid GIF. Use this page to convert and upload it.";
  }
  if (uploadError.isEmpty()) {
    // Keep the old GIF until the validated new file is installed.
    LittleFS.remove("/previous.gif");
    bool hadOld = LittleFS.exists("/active.gif");
    if (hadOld && !LittleFS.rename("/active.gif", "/previous.gif")) uploadError = "Could not preserve the previous GIF.";
    else if (!LittleFS.rename("/incoming.gif", "/active.gif")) {
      if (hadOld) LittleFS.rename("/previous.gif", "/active.gif");
      uploadError = "Could not save the new GIF.";
    }
  }
  if (!uploadError.isEmpty()) {
    if (candidate) free(candidate);
    LittleFS.remove("/incoming.gif");
    if (showingGif && gifData) startPlayer();
    sendError(400, uploadError); return;
  }
  closePlayer(); if (gifData) free(gifData);
  gifData = candidate; gifBytes = candidateBytes;
  showingGif = true; paused = false; infoUntil = 0;
  settings.putBool("useGif", true); startPlayer();
  LittleFS.remove("/previous.gif");
  server.send(200, "application/json", "{\"ok\":true}");
}

void receiveUpload() {
  HTTPUpload &u = server.upload();
  if (u.status == UPLOAD_FILE_START) {
    if (incoming) incoming.close();
    uploadError = ""; received = 0; uploading = true;
    closePlayer();
    if (!storageReady) uploadError = "Display storage is unavailable.";
    else if (u.name != "gif") uploadError = "Expected a GIF file.";
    else {
      LittleFS.remove("/incoming.gif"); incoming = LittleFS.open("/incoming.gif", "w");
      if (!incoming) uploadError = "Could not create upload file.";
    }
  } else if (u.status == UPLOAD_FILE_WRITE) {
    received += u.currentSize;
    if (received > MAX_GIF) uploadError = "Converted GIF exceeds 512 KB.";
    if (uploadError.isEmpty() && (!incoming || incoming.write(u.buf, u.currentSize) != u.currentSize)) uploadError = "Storage full or write failed.";
  } else if (u.status == UPLOAD_FILE_END) {
    if (incoming) { incoming.flush(); incoming.close(); }
  } else if (u.status == UPLOAD_FILE_ABORTED) {
    if (incoming) incoming.close();
    LittleFS.remove("/incoming.gif"); uploading = false;
    uploadError = "Upload interrupted.";
    if (showingGif && gifData) startPlayer();
  }
}

void setup() {
  Serial.begin(115200);
  Wire.begin(SDA,SCL); oledReady = display.begin(SSD1306_SWITCHCAPVCC,0x3C);
  storageReady = LittleFS.begin(false);
  // This project initializes only its own filesystem partition on first use.
  if (!storageReady) { LittleFS.format(); storageReady = LittleFS.begin(false); }
  settings.begin("catdisplay",false);
  if (storageReady) {
    if (!LittleFS.exists("/active.gif") && LittleFS.exists("/previous.gif")) LittleFS.rename("/previous.gif","/active.gif");
    gifData = readGIF("/active.gif",gifBytes);
    if (gifData && !validateGIF(gifData,gifBytes)) { free(gifData); gifData=nullptr; gifBytes=0; }
    LittleFS.remove("/incoming.gif");
  }
  showingGif = gifData && settings.getBool("useGif",true);
  WiFi.mode(WIFI_AP);
  WiFi.softAPConfig(IPAddress(192,168,4,1),IPAddress(192,168,4,1),IPAddress(255,255,255,0));
  bool wifiReady = WiFi.softAP(DISPLAY_AP_SSID,DISPLAY_AP_PASSWORD,6,false,4);
  server.on("/",HTTP_GET,[](){server.sendHeader("Cache-Control","no-store");server.send_P(200,"text/html; charset=utf-8",WEB_PAGE);});
  server.on("/api/status",HTTP_GET,[](){
    String mode = infoUntil ? "info" : showingGif ? "gif" : "cat";
    String json = "{\"mode\":\"" + mode + "\",\"paused\":" + (paused?"true":"false") +
      ",\"hasGif\":" + (gifData?"true":"false") + ",\"storageReady\":" + (storageReady?"true":"false") +
      ",\"oledReady\":" + (oledReady?"true":"false") + ",\"gifBytes\":" + String(gifBytes) +
      ",\"framesShown\":" + String(shownFrames) + ",\"loops\":" + String(loops) +
      ",\"freeStorage\":" + String(storageReady?LittleFS.totalBytes()-LittleFS.usedBytes():0) + "}";
    server.sendHeader("Cache-Control","no-store");server.send(200,"application/json",json);
  });
  server.on("/api/control",HTTP_POST,[](){
    String action = server.arg("action");
    if (action=="play") {
      if (!gifData) {sendError(400,"Upload a GIF first.");return;}
      if (!showingGif || !gifOpen) startPlayer();
      showingGif=true;paused=false;infoUntil=0;settings.putBool("useGif",true);nextFrame=millis();
    } else if (action=="pause") {paused=true;}
    else if (action=="cat") {closePlayer();showingGif=false;paused=false;infoUntil=0;settings.putBool("useGif",false);}
    else if (action=="info") {
      if (!infoUntil && oledReady) memcpy(screenBeforeInfo,display.getBuffer(),sizeof(screenBeforeInfo));
      infoUntil=millis()+10000;showInfo();
    }
    else {sendError(400,"Unknown control.");return;}
    server.send(200,"application/json","{\"ok\":true}");
  });
  server.on("/api/upload",HTTP_POST,finishUpload,receiveUpload);
  // PBM screenshot for verifying the framebuffer without a camera.
  server.on("/screen.pbm",HTTP_GET,[](){
    if(!oledReady){sendError(503,"OLED unavailable.");return;}
    uint8_t image[1034]; memcpy(image,"P4\n128 64\n",10); uint8_t *b=display.getBuffer();
    for(int y=0;y<64;y++)for(int byte=0;byte<16;byte++){
      uint8_t v=0;for(int bit=0;bit<8;bit++)if(!(b[(y/8)*128+byte*8+bit]&(1<<(y&7))))v|=0x80>>bit;
      image[10+y*16+byte]=v;
    }
    server.setContentLength(sizeof(image));
    server.send(200,"image/x-portable-bitmap","");
    server.sendContent((const char*)image,sizeof(image));
  });
  server.onNotFound([](){sendError(404,"Not found.");});
  server.begin();
  if(showingGif)startPlayer();
  if(oledReady)memset(screenBeforeInfo,0,sizeof(screenBeforeInfo));
  showInfo(); infoUntil=millis()+8000;
  Serial.printf("CatDisplay ready. Wi-Fi: %s; page: http://192.168.4.1; AP: %s; OLED: %s; storage: %s\n",DISPLAY_AP_SSID,wifiReady?"OK":"FAILED",oledReady?"OK":"FAILED",storageReady?"OK":"FAILED");
}

void loop() {
  server.handleClient();
  if(uploading){delay(1);return;}
  uint32_t now=millis();
  if(infoUntil){
    if((int32_t)(now-infoUntil)<0){delay(2);return;}
    infoUntil=0;
    if(oledReady){memcpy(display.getBuffer(),screenBeforeInfo,sizeof(screenBeforeInfo));display.display();}
    nextFrame=now;
  }
  if(showingGif && gifOpen){
    if(!paused && (int32_t)(now-nextFrame)>=0){
      if(resetNextFrame){gif.reset();resetNextFrame=false;loops++;}
      int wait=100;int rc=gif.playFrame(false,&wait);
      if(rc<0 || !frameValid){closePlayer();showingGif=false;}
      else{if(oledReady)display.display();shownFrames++;resetNextFrame=rc==0;nextFrame=millis()+constrain(wait,40,10000);}
    }
  }else if(oledReady){static uint32_t last=0;if(now-last>=100){drawCat(now/120);last=now;}}
  delay(2);
}
