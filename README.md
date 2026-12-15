![Vana Atelier XI](docs/banner.png)

# FFXI Vana Fitting Room v1.0.0

![装備検索とミスラの3D試着画面 / Gear search and 3D outfit preview](docs/fitting-room.png)

© SQUARE ENIX

A Japanese and English offline outfit viewer for the Windows version of FINAL FANTASY XI. Unofficial fan project. No Windower, game login, or running game client is required.

## Windows x64

1. Download the Windows ZIP from Releases and extract the entire folder.
2. Launch FFXIVanaFittingRoom.exe. Keep web, licenses and allowed-dats.json beside it.
3. Use English or 日本語 in the header. If auto-detection fails, open Settings and choose the FFXI folder containing ROM.
4. Pick a race and search by Japanese or English name. Drag to rotate and scroll to zoom. Exit closes the local server.

Requires an installed copy of FFXI and a recent browser with WebGL2. Tested on Windows 11 with Edge and a Japanese game installation. Other installations are unverified. The executable is unsigned. Color scanning runs in the background. Some appearances are estimated and may differ from the game.

The local server listens on 127.0.0.1:18761. Game files are read locally. Outfits and color results are stored in the browser. Clearing site data removes them. No game DATs, textures or character saves are included.


## 日本語

Windows版FFXIをインストール済みのPCで使う非公式の3D試着ツールです。Windowerやゲームの起動は不要です。

1. Releases の Windows 版ZIPをすべて展開し、FFXIVanaFittingRoom.exe を起動します。EXEだけを移動しないでください。
2. ヘッダーで言語を変更できます。自動接続できない場合は「初期設定」でROMを含むFFXIフォルダーを指定します。
3. 装備名・部位・色から検索してクリックで試着します。初回の色解析中は解析済みの装備だけが色検索に表示されます。
4. 終了時は「試着終了」を押します。

Windows 11・Edge・日本語版FFXIで確認しています。EXEは未署名です。一部の外観は推定です。ゲームファイルへの書き込みや外部送信は行いません。コーデと解析結果はブラウザー内に保存され、サイトデータの削除で消えます。


## Source and credits

Run launcher.pyw with Python 3.12 on Windows, or use Start.vbs with the Python launcher installed. To build the Windows launcher, run the following in the source directory.

    python -m pip install pyinstaller==6.20.0
    python -m PyInstaller --onefile --windowed --icon VA.ico --name FFXIVanaFittingRoom launcher.pyw

Place the executable beside web, allowed-dats.json and licenses. Include the matching Python license when distributing the executable.

See licenses for Three.js, Vanalytics and Windower resource notices. FINAL FANTASY XI and related game content belong to their respective rights holders. This project is not affiliated with or endorsed by Square Enix. No support or update schedule is planned.

非公式の個人制作ツールです。継続的な更新・サポートの予定はありません。



## License / ライセンス

Original code by Vana Atelier XI is available under the [MIT License](LICENSE). You may use, modify and redistribute it, including commercially, provided you retain the required notices. No warranty is provided.

The MIT grant covers only the original code. It does not grant rights to game content, names, trademarks, artwork or third-party materials. Three.js and Vanalytics retain their MIT notices, and Windower resources retain their BSD terms. See the licenses directory. Game content © SQUARE ENIX.

本プロジェクトの独自コードにはMITライセンスを適用します。著作権表示と許諾文を残すことで、商用利用・改変・再配布が可能です。無保証です。ゲーム関連の著作物、名称、商標、画像、第三者のコードやデータはこの許諾の対象外です。各権利者の条件をご確認ください。
