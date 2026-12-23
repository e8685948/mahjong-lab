---
name: mahjong-lab-dev
description: "麻雀ラボ（e8685948/mahjong-lab）の機能追加、バグ修正、UI・UX改善、AIモデル導入、友人卓・牌譜検討・成績の調整、動作検証、GitHub Pages公開に使用する。麻雀ラボの調査や改修を依頼された場合に、既存機能とスマホ操作を維持しながら作業する。"
---

# 麻雀ラボ開発

1. リポジトリのルートにある `AGENTS.md` を読み、開発方針・麻雀の仕様・ライセンスと検証の基準を確認する。
2. GitHubの `main` の最新コミット、README、依頼に関係するソースとテストを確認する。利用できるチェックアウトがある場合は対象リポジトリと差分を確認する。必要な場合は接続済みGitHubから最新ファイルを取得する。
3. 対象の操作、期待する結果、影響範囲を把握する。既存機能を再利用し、依頼範囲で原因から修正する。周辺機能の変更や新規依存は必要性に応じて判断する。
4. 修正後は影響に応じて下記の検証を行う。
5. ユーザーの依頼範囲と公開権限に沿って、変更だけをGitHubへ反映し、差分と公開状態を確認する。

## ソースの案内

ファイル名や構成は変更されることがあるため、最新版で存在・役割を確認する。

| 作業内容 | 主な確認先 |
| --- | --- |
| 画面・対局操作・設定 | `index.html`, `app.js`, `style.css`, `mobile.css`, `portrait.css`, `landscape.css`, `discard-input.js`, `discard-motion.js` |
| 立体卓・牌 | `webgl-table.js`, `spatial-table.js`, `webgl-table.css`, `tile-art.js`, `tile-depth.css` |
| 対局ルール・合法手・進行 | `game-adapter.js`, `match-settings.js`, `rule-ids.js`, `play-options.js`, `decision-clock.js`, `cpu-pace.js`, `vendor/core.js` |
| AIの追加・推論 | `assistant-ai.js`, `miai-types.js`, `miai-worker.js`, `mikiri-runtime.js`, `pxr-client.js`, `pxr-assets.js`, `epsilon-client.js`, `epsilon/`, `cpu.js`, `vendor/classic.js` |
| 検討・解説・危険度 | `replay-analysis.js`, `review-book.js`, `review-metrics.js`, `miai-compare.js`, `coach.js`, `tile-analysis.js`, `defense.js`, `yaku-guide.js` |
| 友人卓・終局・保存 | `friend-room.js`, `friend-review.js`, `review-history.js`, `tenhou.js`, `study-tools.js`, `match-stats.js`, `win-result.js` |

## 実装と確認

- 対局の変更では、手出し・ツモ切り・赤牌・立直・鳴き・和了・流局を区別し、合法手と得点・局進行に影響があるか確認する。
- AIの変更では、モデルの読込・失敗時の案内・ワーカー終了、対戦／アシスト／再解析、非表示時の裏解析、モデル別キャッシュ、既存設定の復元を確認する。友人卓の各席の視点からテストする。モデルの選択指標の違いは無理に同じ尺度へ変換しない。
- 牌譜の変更では完了・途中終了、友人の視点、過去記録、日付別表示・削除、成績との独立性、外部形式の生成を確認する。
- UIの変更では iPhone 相当（例: 390×844 と 844×390 CSS px）で縦横を確認する。タップ、再タップ、スライド、選択解除、誤操作防止、立体卓のWebGL代替表示を必要に応じて確認する。対象に応じてスクリーンショットも確認する。
- ロジックの変更時は該当の `tests/*.test.mjs` を追加・更新し、`npm test`（`node --test tests/*.test.mjs`）を実行する。静的配信は `python3 -m http.server 8000` などで確認できる。コアやAIのバンドルを修正する場合は既存の生成元と `npm run build` を確認する。通常のUI修正で不要な再生成をしない。
- 実際のモデルが必要なテストは配布条件を確認したうえで取得し、推論結果と合法手の対応を確認する。MiaiにはREADME記載の `tests/real-model.mjs` がある。モックはUIや障害処理の検証に使える。ドキュメントだけなら構文・リンク・差分の確認で足りる。
- 失敗・環境制約があれば原因を調査し、独立して確認できる箇所まで進める。実機確認や通信試験を行えなかった場合は明記する。

## 公開

- GitHubへの反映まで依頼されている作業は、必要な確認後に公開まで進める。調査・説明・提案だけが依頼された場合はコードを変更しない。
- アプリ更新時は現行版から整合するバージョンに更新し、変更したスクリプト・CSSの参照とキャッシュ用クエリを確認する。版番号を変える必要のない文書変更はそのまま登録する。
- 現在のブランチの最新コミットを親にし、意図した差分のみをコミットする。競合時は最新の変更を確認して統合する。強制上書きしない。
- 反映後に対象ファイルを読み返す。Pages経由で公開する変更ではビルド・デプロイの状態を確認する。GitHubへの反映と公開成功を区別する。
- 最後に変更内容、公開版（変更した場合）、テスト結果、制約や未確認事項を簡潔な日本語で報告する。
