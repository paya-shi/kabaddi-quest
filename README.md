# KABADDI QUEST

自分専用のカバディ競技力向上ログです。HTML / CSS / JavaScriptのみで動き、予定・実施記録・XP・メニューはブラウザーの `localStorage` に保存します。

## 起動方法

プロジェクトフォルダーで次を実行し、表示されたローカルURLをブラウザーで開きます。

```powershell
python -m http.server 4173 --bind 127.0.0.1
```

例: `http://127.0.0.1:4173/`

Node.jsがある場合は、JavaScript構文を `node --check app.js` で確認できます。データはこのブラウザー内に保存されるため、別ブラウザーや別端末とは同期されません。定期的に「記録・設定」からJSONを書き出してください。

## GitHub Pages

公開先はリポジトリ `kabaddi-quest` の `main` ブランチ、`/docs` フォルダーです。`docs/` には公開用ファイルだけを置き、ビルド処理は不要です。プロジェクトページのURLは `https://<GitHubユーザー名>.github.io/kabaddi-quest/` になります。

開発時はルートのソースと `icons/` を編集し、次のコマンドで `dist/` を更新してから `docs/` へ同期します。`docs/` は生成物として扱い、直接編集しないでください。

```powershell
Copy-Item index.html, styles.css, app.js, manifest.webmanifest -Destination dist -Force
Copy-Item icons\*.png -Destination dist\icons -Force
New-Item -ItemType Directory -Force docs\icons
Copy-Item dist\index.html, dist\styles.css, dist\app.js, dist\manifest.webmanifest -Destination docs -Force
Copy-Item dist\icons\*.png -Destination docs\icons -Force
```

アプリのCSS、JavaScript、Manifest、アイコンは相対パスを使うため、`/kabaddi-quest/` 配下で動作します。GitHub Pagesの設定で `main` ブランチと `/docs` を選びます。公開URLはHTTPSで利用できます。

公開URLはPCの `localhost` と別の保存領域です。公開前に旧環境の「記録・設定」からJSONを書き出し、公開URLを開いてから読み込んでください。データはアプリからサーバーへ送信されず、自動移行もしません。バックアップJSONには個人の予定・記録が含まれるため、`dist/` や `docs/` に置かず端末内で管理してください。

## iPhone

SafariでHTTPSの公開URLを開き、共有メニューから「ホーム画面に追加」を選びます。アプリ名と黒・赤のアイコンが設定されています。公開先へ移行するときは、先に旧環境でバックアップし、iPhoneのファイルアプリに保存してから公開先の「JSONを読み込む」で復元してください。サービスワーカーはなく、オフライン動作には対応していません。

## ファイル

- `index.html`: アプリ画面とダイアログ
- `styles.css`: モバイルファーストのスタイル
- `app.js`: 画面表示、予定・記録、週間提案、メニュー、バックアップ
- `manifest.webmanifest`: ホーム画面追加用のManifest（サービスワーカー未実装）
- `icons/`: ManifestとiPhoneホーム画面用アイコン
- `dist/`: 公開ファイルのステージング
- `docs/`: GitHub Pagesの公開ルート。`dist/`から同期する

## データ形式

予定には開始・終了時刻を設定できます。両方を空欄にした終日予定も使えます。終了が開始より前になる日またぎ時刻は入力エラーとして案内します。カレンダーの「まとめて登録」では複数日を選び、登録前に日付と重複を確認できます。同じ種別で時間帯が重なる予定は初期状態で除外し、日付ごとに追加を選べます。

バックアップは `version: 1` のJSONです。読み込み時は構造を検証し、確認ダイアログの後に現在の保存データを置き換えます。既存の時刻なし予定も読み込めます。XPは完了時に一度だけ加算され、予定未達成や休養では減りません。