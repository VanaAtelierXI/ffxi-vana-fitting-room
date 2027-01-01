# FFXI Vana Fitting Room

**Building from source?** Download [Vana-Atelier-XI-v1.4.0-Source.zip](https://github.com/VanaAtelierXI/ffxi-vana-fitting-room/releases/download/v1.4.0/Vana-Atelier-XI-v1.4.0-Source.zip) for the complete source with the model. For a Git checkout or GitHub’s automatic source archives, copy `web/models/gearnet.onnx` from that ZIP to the same location before using Match gear.

**Try on FINAL FANTASY XI gear in 3D before you go looking for it in Vana’diel.** Pick a race, mix pieces from different sets, and save up to ten outfits on your PC. You can leave the game closed. No login or Windower required.

[**Download for Windows x64**](https://github.com/VanaAtelierXI/ffxi-vana-fitting-room/releases/latest) · [First launch](#first-launch) · [Find gear by color](#find-gear-by-color) · [Troubleshooting](#troubleshooting)

![English view of a Mithra wearing the Aurore set, with the outfit on the left, pink search results in the middle and a 3D preview on the right](docs/aurore-en.png)

*The Aurore set on a Mithra. The **Pink** filter is on, so the results show the matching pieces the app has scanned so far.*

## Match gear from a screenshot · v1.4.0 beta

Spotted an outfit you want to try? **Start with a front-facing screenshot showing the whole character, from head to toe.** A clear view of both hands and feet helps.

1. Click **Match gear** and open an image or paste it with Ctrl+V.
2. Choose the race and direction. Align the markers with the top of the head and the soles of the feet.
3. Click **Find matches**. Review suggestions for the head, body, hands, legs and feet. Pick an alternative if needed, then click **Try checked slots**. A second angle can help with hidden details.

Sorry if the AI guesses wrong! Small accessories, gloves and hidden pieces can be tricky. Look-alike items may share a model, and new appearances require a model update. The percentages are model estimates. The screenshot is processed on your PC without being uploaded. The Windows ZIP includes the trained model, so no Python setup or training is needed.

The model is a modified DINOv2 ViT-S/14 with registers, fine-tuned on synthetic outfit renders. See the [model notice](licenses/DINOv2-NOTICE.txt), [Apache 2.0 license](licenses/Apache-2.0-LICENSE.txt) and [ONNX Runtime license](licenses/ONNXRuntime-MIT.txt).

## First launch

You need **64-bit Windows**, an installed copy of **FINAL FANTASY XI for Windows**, and the Microsoft Edge WebView2 Runtime with WebGL2 support. The app is unofficial and the executable is unsigned. The English interface has been tested with a Japanese FFXI installation on Windows 11. Other game installations are unverified.

1. Open the [latest release](https://github.com/VanaAtelierXI/ffxi-vana-fitting-room/releases/latest). Under **Assets**, choose the file ending in **Windows-x64.zip**. The source archives are for developers.
2. Extract the whole ZIP into a new folder. Keep the files together and run `FFXIVanaFittingRoom.exe`.
3. If the interface opens in Japanese, click **English** in the top bar.
4. The app looks for FFXI automatically. If it cannot find the game, open **Settings → Choose FFXI folder**. Select the folder that **contains** `ROM`, one level above it.
5. Choose **Settings → Update equipment** on first use and after each FFXI patch. A yellow dot on **Settings** means the app needs your attention. Open it to see the equipment status.

## Choose a theme

Click a circle just left of the language button. **Blue** is the default. **White** keeps the blue header and character panel and puts your character against gray. **Black** uses a dark background with gold accents. A gold ring marks your choice.

You can also use **Settings → Theme**. The app remembers your choice on this PC.

## Try your first outfit

Want to see whether the Aurore Beret works with the Doublet? Here’s how to recreate the look above.

1. Under **Character**, choose **Mithra** and **Standing**. Choose your race first because changing it clears the current gear.
2. In **Find gear**, type `Aurore`. Leave the color filters off for now. You can search by English or Japanese name while the color scan runs.
3. Click **Aurore Doublet**, then **Aurore Beret**. Click the beret again to take it off. The rest of the outfit stays in place.
4. Add the Gloves, Brais and Gaiters. Drag to rotate, scroll to zoom, or right-drag to pan. **Fit view** brings the whole character back into frame.
5. Under **Saved outfits**, enter a name and click **Save outfit**. Click a saved name to load it. **Use a different name to keep a second version.** Reusing a name updates that outfit.

Turn on **Group variants** to keep upgrades together. Click the **×2** or **×3** count beside an item to cycle through its variants. Click the item name to equip or remove the displayed piece.

## Find gear by color

Looking for white gloves to go with a pink doublet? Clear the name field, choose **Hands** under **Slot**, then click the white swatch. Try a pair directly from the results.

The app renders each piece from four angles and estimates its colors from the 3D appearance. **The first scan runs in the background for each race.** Results fill in as the scan progresses. If a piece seems to be missing, click **Clear** beside the color menu and search by name.

| With Blue and White selected | What you’ll see |
| --- | --- |
| **All selected colors** | Pieces that include both blue and white |
| **Any selected color** | Pieces that include blue, white, or both |
| **Primary color** | Pieces whose main color is blue or white |

The ten filters group gray with black, gold with yellow, silver with white, and cyan and navy with blue.

### Change how an item is classified

Suppose a coat shows up under **White**, but you’d look for it under **Blue**. You can change its search colors without changing how the coat looks.

1. **Right-click the item name** in the results, or focus it and press **Shift+F10**.
2. Select **Blue** alone and click **Save**. The coat disappears from white results. Click **Clear**, then choose **Blue** to find it again.
3. For a blue coat with white trim, select **Blue** first and **White** second. The first color you select becomes the primary color.

![Color editor for the Aurore Doublet with Pink selected first and Black selected second](docs/manual-colors-en.png)

*Here, Pink is primary and Black is secondary. The two matching appearances are Aurore Doublet and Aurore Doublet +1.*

A pencil marks edited results. A correction applies across races to every item sharing the same slot and model ID. It survives rescans. Right-click the item and choose **Use automatic colors** to undo it.

## Save, back up and update

| What you want to do | Where to go |
| --- | --- |
| Back up or restore outfits | **Settings → Transfer outfits → Export** or **Import** using `Vana-Outfits.json` |
| Review, reset or transfer color corrections | **Settings → Manage manual colors** using `Vana-Colors.json` |
| Pause a scan or start over for one race | **Settings → Equipment color scan** |
| Install a newer release | Close the app, extract the new Windows ZIP into a fresh folder and launch the new EXE under the same Windows account. |

Use **Exit** or close the window when you’re done. The app remembers the window size, position and maximized state.

<details>
<summary>Moving outfits from the original browser version</summary>

1. Close all instances and run `Browser.cmd` from the new Windows download.
2. Open `http://127.0.0.1:18761/` in the browser profile you used for your old outfits.
3. Choose **Settings → Transfer outfits → Export**, save `Vana-Outfits.json`, then choose **Exit**.
4. Launch `FFXIVanaFittingRoom.exe` and use **Settings → Transfer outfits → Import**. You can keep ten outfits in total. The original browser data stays intact. Equipment and color scans run separately in the desktop app.

</details>

## Troubleshooting

**The window won’t open.** Check that the whole archive was extracted, including the `desktop` and `web` folders. Check that WebView2 Runtime is installed and close any other instance of the fitting room.

**A new item is missing after a game update.** Run **Update equipment** and check **Unresolved equipment**. If you selected the game folder manually, select it again after patching. Manual folder access lasts for the current session. The app can infer some upgrades from matching names, slots and icons when only one known appearance fits. New models or formats may require an app update.

**Gear looks different in the game.** The preview uses static poses. Some appearances and colors are estimates. Headgear can hide hair, and full-body gear can hide other slots. Try switching between **Standing** and **Battle stance** to inspect weapons.

## Privacy and local storage

The viewer reads game files on your PC. It does not modify them or upload them. The app serves its interface locally at `127.0.0.1:18761` and stops the server on exit. No game DATs, textures or character saves are bundled.

The desktop app stores outfits, color corrections and scan results in its dedicated WebView2 profile. Removing that profile deletes the saved data. Export your outfits and corrections before clearing it.

<details>
<summary>Build from source on Windows</summary>

Download [Microsoft.Web.WebView2 1.0.2903.40](https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg). From the source directory, run the following in PowerShell with Python 3.12 installed. Adjust the package path if needed.

```powershell
.\BuildDesktop.ps1 -Package .\microsoft.web.webview2.1.0.2903.40.nupkg
python launcher.pyw
```

To build the Windows launcher, run these commands after closing the viewer.

```powershell
python -m pip install pyinstaller==6.20.0
python -m PyInstaller --onefile --windowed --icon VA.ico --name FFXIVanaFittingRoom launcher.pyw
```

Place the executable beside `desktop`, `Browser.cmd`, `web`, `allowed-dats.json` and `licenses`. Include the matching Python license when distributing the executable.

</details>

## Credits and license

Vana Atelier XI is an unofficial fan project, unaffiliated with Square Enix. No support or update schedule is planned.

Original code is available under the [MIT License](LICENSE). Keep the required notices when using, modifying or redistributing it. No warranty is provided. The license covers only original code. Game content, names, trademarks, artwork and third-party materials remain subject to their respective rights. See [third-party notices](licenses/) for Three.js, Vanalytics, Windower resources and WebView2.

FINAL FANTASY XI and related game content © SQUARE ENIX.
