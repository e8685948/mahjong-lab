# Mahjong Lab · 麻雀練習室

ブラウザでMiai 3人と四人麻雀の東風戦・半荘戦（東南戦）を打ち、牌譜検討タブで自分の選択とMiaiの候補を見比べる個人練習アプリ。ログイン、APIキー、サーバー側の処理はいりません。練習用の四麻ルール（25,000点持ち、赤各1、喰いタンあり、延長なし）です。EMA・天鳳・雀魂の公式ルールと完全一致するものではありません。

- **対局**：牌をタップして打牌。ツモ・ロン・立直・鳴きなどは、可能な局面だけ選択肢が出ます。対局形式は開始前に選択。河は各席から見た向きです。他家3人の手牌は卓の3辺に並び、公開をオフにしても裏向きの牌が残ります。練習用に表向きで現在の手牌やその局の配牌も確認できます。自分の手番には、Miaiの推奨打牌のうち最上位の牌に矢印を表示します。対局中の矢印表示はオフにできます。
- **牌譜検討**：対局中に自分が選んだ判断を端末に保存。前後移動で当時の手牌・河・ドラ・候補を表示。新しい対局では、他家3人の手牌と配牌も振り返れます。%はMiaiの手の選択確率で、勝率ではありません。
- **保存**：直近10対局の判断（未完了含む）をそのブラウザのストレージに保存。JSON書き出し対応。外部サイトの牌譜のインポート、端末間同期、途中対局の再開は未対応です。
- **用途**：このアプリ内の対戦と対局後の練習専用。外部対局のリアルタイム補助には使わないでください。

「横画面」を選んでスマホを横にすると、卓・手牌と操作パネルが横並びになります。「縦画面」で元に戻せます。端末の向き設定は変更しません。

## 起動
このフォルダーをサーバーで配信してください。HTMLを直接開く `file://` は非対応です。

```sh
python3 -m http.server 8000
# ブラウザで http://localhost:8000/
```

GitHub Pagesなら、リポジトリのルートに配置し、Settings → Pages → Deploy from a branch → 対象ブランチの `/(root)` を指定します。`.nojekyll` も含めてください。決められたアカウントからのpush権限が必要です。

初回は四麻の未改変モデル（約50 MB）を読み込みます。このリポジトリにはモデルを同梱せず、下記の参考リポジトリの固定コミット（または同じ内容を配信する参考サイト）から取得・検証し、端末内にキャッシュします。モデル込みZIPを使う場合は `models/riichi-4p-2612.safetensors` から読み込みます。対局・判断データは送信しません。

## 実装とクレジット
- [参考サイト / ryubosteri-art/mahjong-practice](https://github.com/ryubosteri-art/mahjong-practice) のコミット `7fcb2f2d94f250d86bed83b4c7c9544f732c8877` から、四麻モデル・WebAssembly・牌画像を利用。参考サイトのアプリ本体（HTML、対局エンジン、UI）はコピーしていません。
- **Miai Mahjong by nanomena** — https://riichi.miai.moe/ 。四麻モデル © 2026 nanomena、未改変、[Miai Model License 1.0](licenses/Miai-Model-License.txt)。
- **Mikiri** © 2026 nanomena — https://github.com/nanomena/mikiri 。参考サイト配布のWASIビルドを使用、[MIT](licenses/mikiri.MIT.txt)。
- **majiang-core** © 2021 Satoshi Kobayashi — https://github.com/kobalab/majiang-core コミット `7e964296dd8eb5ff5a32f8182acdc6a0c2a81cbb`、[MIT](licenses/majiang-core.MIT.txt)。`vendor/core.js` は同梱ソースを `npm run build` で連結したもの。
- **牌画像** — [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles)、参考サイトの軽量化版、[CC0](assets/tiles/LICENSE.md)。

## 確認
```sh
npm test
node tests/real-model.mjs models/riichi-4p-2612.safetensors
# シャッフルした通常ルールの全対局も確認する場合（数分以上）
node tests/real-model.mjs models/riichi-4p-2612.safetensors --full
```
