# FR-S RGB display parts list

Researched 2026-11-16. Prices are USD before shipping, tax, and import charges. Intended for one Waveshare standard P2 64x64 panel, inside a dark-tinted 2013 Scion FR-S rear window, primarily at night. No parts have been purchased. This is a proposed build; the color-matrix hardware has not been bench-tested.

## Reuse

- One existing classic ESP32 development board from photos 1 or 2, provided its pinout and row spacing match ESP32-DevKitC V4. The photos appear to show 38-pin boards, but their clone-board layout must be checked before inserting one into an adapter.
- Existing USB data cable and computer.
- Keep the XIAO OLED assembly as the working prototype.

## Display electronics

| Qty | Part | Listed price | Availability evidence | Link |
| --- | --- | ---: | --- | --- |
| 1 | Waveshare RGB-Matrix-P2-64x64, **Standard Ver.**, 128x128 mm, HUB75, 1/32 scan, 5 V / 3 A | $28.99 | Standard option had Add to Cart on live product page | https://www.waveshare.com/product/modules/others/rgb-matrix-p2-64x64.htm |
| 1 | Seengreat RGB Matrix Adapter Board **(E)**, SKU 250911 | $13.99 | Manufacturer lists Add to Cart | https://seengreat.com/product/327/compatible-with-esp32-s3-devkitc-1-and-esp32-devkitc-development-board |
| 1 pack, optional | Short male/female jumper wires, Adafruit 1953, 20 x 3 inches | $1.95 | Product page lists in stock | https://www.adafruit.com/product/1953 |

The adapter is specifically for ESP32-DevKitC V4 and ESP32-S3-DevKitC-1; it is not a generic fit for every ESP32. It provides the HUB75 connector, buffering, and panel power connectors. Its GPIO mappings differ by revision, so firmware must match the delivered version. Its published schematic labels the buffer chips 74HC245; do not assume it is an AHCT-specific adapter. Check the actual board markings and signal operation during the bench test. If there is a mismatch, a dedicated matrix controller or a separately verified HCT/AHCT interface is the alternative.

The adapter kit lists two panel power wires, a signal wire, a USB-C cable, and an accessory pack. The panel package also lists a power terminal adapter and 16-pin ribbon cable. These included cables should avoid a separate ribbon/harness purchase, but check both packages when delivered.

## Car power

| Qty | Part | Listed price | Availability evidence | Link |
| --- | --- | ---: | --- | --- |
| 1 | PowerStream **PST-DCZ0505**, regulated 5 V / 5 A vehicle converter, screw terminals | $57.60 | Manufacturer publishes price; live inventory/dispatch time is not stated | https://www.powerstream.com/dc-dcz0503.htm |
| 1 | MPD **ZA5073-B**, fused 12 V accessory plug with 6 ft wire leads, rated 5 A | $10.46 | DigiKey product listing shows stock | https://www.digikey.com/en/products/detail/mpd-memory-protection-devices/ZA5073-B/2330505 |
| 2 packs | DFRobot **FIT0585**, red/black 18 AWG silicone wire, nominal 1 m pack | $2.50 each | Manufacturer lists product; checkout stock should be checked | https://www.dfrobot.com/product-1761.html |
| 1 | Adafruit **369**, 5.5x2.1 mm male barrel plug to screw terminals | $2.00 | Product page/distributor listings available | https://www.adafruit.com/product/369 |

The PowerStream converter is expressly designed for operating 5 V equipment in 12/24 V vehicles. Its 5 A version is rated for continuous operation up to 65 C, and reverse-polarity protection depends on an inline 5 A fuse as specified by the manufacturer. Confirm the accessory plug's fuse meets that requirement. This is the reason this supply was selected over an unverified cheap buck module.

Use the 12 V cable for the long run and locate the converter near the rear display, with ventilation and protected terminals. The six-foot accessory cable may need extending after measuring the route. Keep the 5 V run short (target about 30 cm). Check the delivered adapter's barrel dimensions before using the proposed 2.1 mm plug. Feed **5 V only** into the matrix adapter; its DC socket does not accept car voltage.

```text
FR-S accessory socket
  -> fused 12 V lead / extension as needed
  -> vehicle converter near display
  -> short regulated 5 V lead
  -> matrix adapter DC input
       -> supplied power harness -> panel
       -> controller power

ESP32 -> adapter HUB75 -> supplied ribbon -> panel INPUT
```

All grounds are common. Panel current passes through the adapter's specified power path, not through the ESP32 development board. Do not connect USB programming power and an external 5 V source simultaneously until the actual board's power-isolation arrangement has been checked.

## Enclosure and mounting: fit before ordering

No verified direct-fit rear-window bracket was found for this specific panel and FR-S. The following are fabrication items, not a finished mounting kit:

- One ventilated, electrically insulating rear enclosure/bezel for a 128x128 mm panel and 70x60 mm adapter. A custom ASA print is the preferred compact option; obtain a quote after measuring panel connector and screw locations. Do not use ordinary PLA for a sun-exposed car enclosure.
- An off-the-shelf alternative is [Hammond 1554R2GY](https://www.newark.com/hammond/1554r2gy/enclosure-plast-multipurpose-pc/dp/98H1140), listed at $39.84, with 160x160x60 mm external dimensions. It requires a front cutout, ventilation, and internal mounts. Internal corner bosses and panel clearance must be checked against drawings before purchase; the outside dimensions alone do not prove fit. The 5 V converter should remain outside this display enclosure.
- One piece of [Everbilt 1/2-inch x 3-foot x 1/16-inch aluminum angle, model 6442](https://www.homedepot.com/p/332733650), listed at $6.47, for a proposed support bracket. Its shape, length, and vehicle anchoring remain to be designed after inspecting the rear shelf. Do not drill the vehicle or modify seatbelt/child-restraint anchors based on this list.
- M3 panel screws/standoffs/washers; M2.5 hardware for the adapter if not supplied. Screw lengths depend on actual mounting depths.
- A secondary retention tether, thin anti-rattle foam, cable grommets, cable ties, and insulated wire splices or heat-shrink. Budget roughly $15-25 for these small items; this is an allowance, not a vendor quote.

Do not attach the assembly directly to tint film or defroster traces. Keep the center brake light, rearward view, and airbag deployment areas clear. A loose enclosure resting on the rear shelf is not an adequate vehicle mount. A photo and measurements of the intended mounting area are needed to finalize the bracket.

## Optional bench supply and tools

- [Adafruit 1466](https://www.adafruit.com/product/1466), UL-listed 5 V / 4 A desktop supply, $14.95, listed in stock. Sufficient for the selected 3 A panel plus one ESP32 for initial testing; it is not the car power converter.
- Multimeter, wire stripper, suitable screwdriver, and drill/cutting tools for the enclosure/bracket. Insulated crimp connectors and the corresponding crimping tool if making wire extensions. Do not buy these again if already owned.

No Raspberry Pi, subscription, separate SD card, or additional OLED is required. A separate Wi-Fi-enable button can be avoided by making the existing ESP32 BOOT button accessible, subject to the final pin mapping and firmware design.

## Cost and purchasing limits

The main electrical items (panel, adapter, vehicle converter, fused lead, two wire packs, and barrel plug) total **$118.04**. Optional short jumper pack and bench supply bring that to **$134.94**. Enclosure, mounting, miscellaneous hardware, tools, and shipping are additional; the custom enclosure and vehicle bracket are not yet quoted.

The power converter's published price is not proof of current stock. Check dispatch availability before ordering it. For the enclosure and mounting, complete the physical fit check first. The existing OLED firmware must be adapted for color HUB75 output; this is not an interchangeable screen on the current sketch.

Sources for integration: [Seengreat adapter wiki](https://seengreat.com/wiki/186/) and [Waveshare panel documentation](https://docs.waveshare.com/RGB-Matrix-Px-64x64).
