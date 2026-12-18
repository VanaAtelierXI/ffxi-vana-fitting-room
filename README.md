![Vana Atelier XI](docs/banner.png)

# FFXI Vana Fitting Room v1.3.0

A Japanese and English offline outfit viewer for the Windows version of FINAL FANTASY XI. Unofficial fan project. No Windower, game login, or running game client is required.

[Windows x64 版をダウンロード / Download for Windows](https://github.com/VanaAtelierXI/ffxi-vana-fitting-room/releases/latest)

![試着画面（v1.0.0） / Outfit preview (v1.0.0)](docs/fitting-room.png)

装備名を右クリックして検索色を補正できます。ウィンドウのサイズと位置は次回も復元されます。

Right-click an item to correct its colors. Window size and position are remembered.

## Windows x64

1. Download the Windows ZIP from Releases and extract the entire folder.
2. Launch FFXIVanaFittingRoom.exe. Keep all extracted files together. The app opens in a dedicated WebView2 window.
3. Use English or 日本語 in the header. If auto-detection fails, open Settings and choose the FFXI folder containing ROM.
4. Pick a race and search by Japanese or English name. Click an equipped item again to remove it. Use the × count to cycle grouped variants. Drag to rotate and scroll to zoom. Exit closes the local server.

Requires an installed copy of FFXI and Microsoft Edge WebView2 Runtime with WebGL2. Tested on Windows 11 with Edge and a Japanese game installation. Other installations are unverified. The executable is unsigned. Color scanning runs in the background. Some appearances are estimated and may differ from the game.

The local server listens on 127.0.0.1:18761. Game files are read locally. Outfits and color results are stored in the dedicated WebView2 profile. Removing this profile deletes them. No game DATs, textures or character saves are included.


## 日本語

Windows版FFXIをインストール済みのPCで使う非公式の3D試着ツールです。Windowerやゲームの起動は不要です。

1. Releases の Windows 版ZIPをすべて展開し、FFXIVanaFittingRoom.exe を起動します。EXEだけを移動しないでください。
2. ヘッダーで言語を変更できます。自動接続できない場合は「初期設定」でROMを含むFFXIフォルダーを指定します。
3. 装備名・部位・色から検索してクリックで試着します。もう一度押すと外れます。同名装備は右端の「×数字」で切り替えます。初回の色解析中は解析済みの装備だけが色検索に表示されます。
4. 終了時は「試着終了」またはウィンドウ右上の「×」を押します。

Windows 11・Edge・日本語版FFXIで確認しています。EXEは未署名です。一部の外観は推定です。ゲームファイルへの書き込みや外部送信は行いません。コーデと解析結果はアプリ専用の領域に保存されます。専用ウィンドウには Microsoft Edge WebView2 ランタイムが必要です。


## 旧版のコーデを移す / Transfer saved outfits

1. 試着室をすべて閉じ、v1.3.0 の Browser.cmd を起動します。旧版を使ったブラウザーと同じプロファイルで開いてください。別のブラウザーが開いたら、旧版を使ったブラウザーで http://127.0.0.1:18761/ を開きます。
2. 「初期設定 → コーデの移行 → 書き出す」で Vana-Outfits.json を保存し、「試着終了」を押します。
3. FFXIVanaFittingRoom.exe を起動し、「初期設定 → 読み込む」で保存したファイルを選びます。保存枠は合計10件までです。旧版の保存内容は残ります。色解析と装備データの更新は専用ウィンドウでやり直してください。

Close all instances. Run Browser.cmd and use your old browser profile at http://127.0.0.1:18761/. Choose Settings → Transfer outfits → Export, then Exit. Start the EXE and use Settings → Import to load Vana-Outfits.json. Up to ten outfits total. The original browser data stays intact. Equipment and color caches are rebuilt separately.

## 装備データを更新 / Update equipment

初回とFFXI更新後に「初期設定 → 装備データを更新」を押してください。自動接続時は起動時に装備表とファイル対応表のサイズ・更新日時を確認し、初回と変更時にボタンに印を付けます。更新結果はアプリ内に保存します。手動でフォルダーを選択した場合は、そのセッションだけ有効です。ファイル選択方式では更新後に選択し直してください。

同じ部位、日英の強化前名称、アイコン参照と画像が一致し、既存の外観を一つに絞れた場合に限って推定登録します。同じ名前・外観の重複は追加しません。未対応一覧には以前からある装備も含まれます。新しいモデルや形式にはツールの更新が必要な場合があります。

色は3D描画を4方向から解析した推定です。灰は黒、金は黄、銀は白、水色と紺は青にまとめ、10色で検索できます。

Use Settings → Update equipment on first use and after each FFXI patch. With automatic detection, the app checks file timestamps and sizes at startup and marks Settings when a scan is due. Results are cached in the app. Manually chosen folders are session-only. Reselect files after a patch.

Only matching upgrade families with the same slot, Japanese and English base names, identical icon reference and pixels, and a single known model are added as estimates. Duplicate looks are skipped. Unresolved equipment may include older items. New models or formats may require an app update.

Colors are estimated from four views. Ten filters group gray with black, gold with yellow, silver with white, and cyan and navy with blue. 

## Source and credits

Download [Microsoft.Web.WebView2 1.0.2903.40](https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg) and run .\BuildDesktop.ps1 -Package path-to-downloaded.nupkg in PowerShell to create the desktop folder. Run launcher.pyw with Python 3.12 on Windows, or use Start.vbs with the Python launcher installed. To build the Windows launcher, run the following in the source directory.

    python -m pip install pyinstaller==6.20.0
    python -m PyInstaller --onefile --windowed --icon VA.ico --name FFXIVanaFittingRoom launcher.pyw

Place the executable beside desktop, Browser.cmd, web, allowed-dats.json and licenses. Include the matching Python license when distributing the executable.

See licenses for Three.js, Vanalytics and Windower resource notices. FINAL FANTASY XI and related game content belong to their respective rights holders. This project is not affiliated with or endorsed by Square Enix. No support or update schedule is planned.

非公式の個人制作ツールです。継続的な更新・サポートの予定はありません。



## License / ライセンス

Original code by Vana Atelier XI is available under the [MIT License](LICENSE). You may use, modify and redistribute it, including commercially, provided you retain the required notices. No warranty is provided.

The MIT grant covers only the original code. It does not grant rights to game content, names, trademarks, artwork or third-party materials. Three.js and Vanalytics retain their MIT notices, and Windower resources retain their BSD terms. See the licenses directory. Game content © SQUARE ENIX.

本プロジェクトの独自コードにはMITライセンスを適用します。著作権表示と許諾文を残すことで、商用利用・改変・再配布が可能です。無保証です。ゲーム関連の著作物、名称、商標、画像、第三者のコードやデータはこの許諾の対象外です。各権利者の条件をご確認ください。


## 手動の色補正 / Manual colors

装備名を右クリックし、主色から順に色を選択して保存します。同じ部位・外観IDの装備に全種族で適用され、再解析しても維持されます。初期設定の「手動補正の管理」から一覧、解除、JSONの書き出しと読み込みができます。

Right-click a search result and select the primary color first. Corrections apply to every race and item sharing the same slot and model ID. Use Settings → Manage manual colors to edit, reset, export or import overrides. Rescanning preserves these choices.
