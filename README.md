# Saion Tanaka — Portfolio

ビルド不要の静的サイト（HTML / CSS / JS + Three.js）。GitHub Pages にそのまま置けます。

## ローカル確認

ES Modules を使うため `file://` では動きません。簡易サーバーで開いてください。

```powershell
npx serve .
```

Node が無ければ `py -m http.server 3000`（Python）でも可。

## 構成

| ファイル | 役割 |
| --- | --- |
| `js/data.js` | **表示テキストはすべてここ**（プロフィール / Works / History / Certifications / Tech Stack） |
| `js/main.js` | 描画・ハッシュルーティング・View Only |
| `js/space.js` | Three.js の太陽系（地球・火星・土星・太陽）とカメラ移動 |
| `css/style.css` | デザイン |
| `assets/textures/` | 任意。実写テクスチャを置くと自動で優先利用 |

## テクスチャ

`assets/textures/` に以下のファイルがあればそちらを使い、無ければ実行時に生成される手続き型テクスチャにフォールバックします（404 でも壊れません）。

`earth_day.jpg` `earth_night.jpg` `earth_clouds.jpg` `earth_specular.jpg` `mars.jpg` `saturn.jpg` `saturn_ring.png`（透過PNG） `sun.jpg`

同梱済み（NASA）：`earth_day.jpg` `mars.jpg` `saturn.jpg`。夜景・雲・環は未同梱のため、雲と環は生成テクスチャ、地球の夜側は暗いままです。
（`earth_day.jpg` があれば実写を使用。`earth_night.jpg` が無い場合、夜景の光は出ません）

## Credits

- Earth: Blue Marble: Next Generation, NASA Earth Observatory (Reto Stöckli, NASA GSFC)
- Mars: NASA/Jet Propulsion Laboratory & Caltech (Viking images processed at USGS)
- Moon: NASA's Scientific Visualization Studio, CGI Moon Kit (lroc_color_2k.jpg → `moon.jpg`, ldem_3_8bit.jpg → `moon_bump.jpg`)
- Saturn: NASA/JPL-Caltech generated planetary map (fictional texture)

## 備考

- Three.js は jsDelivr の CDN（`index.html` の importmap）から読み込みます。読み込めない場合も 3D なしで通常のページとして閲覧できます。
- フォントは Google Fonts（Inter / Noto Sans JP）。
