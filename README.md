# CALL / CLUTCH

実際の試合データをもとに、VALORANTの戦術判断に挑戦するミニマップ・チャレンジです。NRG vs Cloud9のFracture戦から作成した5つの局面で、マップ上の位置や移動経路、スパイク状況、残り時間、経済情報を読み、次のコールを選びます。

画面と選択肢は英語・日本語に対応しています。プレイはPCブラウザーを推奨します。

## 遊び方

1. 各局面で、まず3秒間マップを観察します。この間も回答できます。
2. 観察後は15秒以内に4つのコールから選びます。リプレイはタイマーや観察時間をリセットしません。
3. 5局面を終えると、スコア、正答率、各ラウンドの評価とローカルランキングを確認できます。

4択は次の4段階で評価され、`OPTIMAL`と`VIABLE`は有効なコール（正解扱い）です。

| 評価 | 意味 | 正解扱い |
| --- | --- | --- |
| `OPTIMAL` | 最善 | はい |
| `VIABLE` | 有効・次善 | はい |
| `RISKY` | 危険 | いいえ |
| `BLUNDER` | 悪手 | いいえ |

有効なコールには判断の速さに応じたボーナスが加わり、連続して有効な判断をするとコンボが続きます。結果には4段階評価の内訳と、実際の試合の後続観測・ラウンド結果が表示されます。

## 操作と言語

| 操作 | 動作 |
| --- | --- |
| `1`〜`4` | 対応する選択肢を選ぶ |
| `R` | マップの移動経路を最初からリプレイする |
| `Enter` / `Space` | 回答後に次の局面または結果へ進む |
| `EN` / `JP` | 表示言語を切り替える |
| 音声ボタン | 効果音のオン・オフを切り替える |

テンキーの`1`〜`4`も選択に使えます。回答中はリプレイできます。入力欄にフォーカスしている間、キーボードショートカットは無効です。

言語はURLからも指定できます。`#jp`または`?lang=jp`で日本語、`#en`または`?lang=en`で英語になります。指定がない場合は英語が初期表示です。言語ボタンはページを再読み込みせずURLのハッシュを更新し、ブラウザーの戻る・進むにも連動します。

ランキングは現在のブラウザーの`localStorage`に保存される上位5件です。サーバーへの送信や共有ランキングではありません。ブラウザーの保存機能が使えない場合、ランキングはそのセッション中のみ表示されます。

## 開発環境

- Node.js 22.12以降を推奨
- npm

依存関係をインストールして開発サーバーを起動します。

```sh
npm ci
npm run dev
```

表示されたローカルURLをブラウザーで開いてください。主な確認コマンドは次のとおりです。

```sh
# TypeScriptの確認と本番ビルド
npm run build

# Lint
npm run lint

# 自動テスト
node --experimental-strip-types --test tests/*.test.mjs

# ビルド済みアプリのローカルプレビュー（先にnpm run buildを実行）
npm run preview
```

## データとシナリオ

アプリ実行時は`src/data/scenarios.ts`にある正規化済みのシナリオを使用します。GRIDの元データや`src/data/grid-extracted.json`を実行時に`import`または`fetch`することはありません。ゲームを動かすために元データや抽出ファイルを用意する必要もありません。

`scripts/extract-grid-scenarios.mjs`は、ハッカソン開発時に指定試合からローカル用の抽出JSONを再生成する補助スクリプトです。実行する場合は、GRIDデータ一式（`val/series.csv`、`meta/games.csv`、試合イベントファイル）と`zstd`コマンドが必要です。データの既定位置はプロジェクトの隣にある`../stl-hackathon-2026-grid-starter`です。別の場所を使うときは`STL_DATA_DIR`でデータルートを指定します。

```sh
# 必要なデータが既定位置にある場合
node scripts/extract-grid-scenarios.mjs

# データルートを明示する場合
STL_DATA_DIR=/path/to/stl-hackathon-2026-grid-starter node scripts/extract-grid-scenarios.mjs
```

生成先は`src/data/grid-extracted.json`です。このファイルとGRIDの生データ・中間ファイルはローカル作業用であり、コミット、公開、再配布をしないでください。`.gitignore`では抽出JSON、JSONL・Zstandardファイル（`*.jsonl`、`*.zst`）、および`val/series.csv`と`meta/games.csv`を除外しています。

## 主なファイル

| パス | 役割 |
| --- | --- |
| `src/Game.tsx` | 画面遷移、回答、タイマー、キーボード操作 |
| `src/data/scenarios.ts` | アプリが使う5つのシナリオと表示データ |
| `src/mapCoordinates.ts` | Fractureミニマップへの座標変換と移動表示 |
| `src/gameLogic.ts` | 回答時間とスコア計算 |
| `src/leaderboard.ts` | ブラウザー内ランキングの検証・保存 |
| `scripts/extract-grid-scenarios.mjs` | ローカルGRIDデータからの抽出JSON生成 |
| `tests/` | スコア、シナリオ、座標、操作、音声などの自動テスト |

## 使用技術

React、TypeScript、Viteを使用しています。LintにはOxlint、テストにはNode.jsの組み込みテストランナーを使用しています。
