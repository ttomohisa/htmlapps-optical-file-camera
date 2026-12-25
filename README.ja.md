# Optical File

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-optical-file-camera/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-optical-file-camera/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-optical-file-camera/)

[English README](README.md)

Optical File は、小さなファイルを**連続QRのAnimated WebP**へ変換し、別端末のカメラで読み取るか、WebPを直接解析して元ファイルへ復元する、プライバシー重視の単一HTMLアプリです。

## 🚀 デモ

### [GitHub PagesでOptical Fileを開く](https://ttomohisa.github.io/htmlapps-optical-file-camera/)

GitHub Pagesから最初のHTMLを読み込んだ後、ファイル読み込み、gzip圧縮、QR生成、Animated WebP生成、カメラ解析、復元、CRC32検証、SHA-256検証は端末内で処理します。選択したファイルやカメラ映像をアプリがサーバーへアップロードすることはありません。

## 主な機能

- **最大1 MiB**のファイルをAnimated QR WebP（`.webp`）へ変換
- 別端末に表示したAnimated QRを**カメラで読み取って復元**
- WebPファイルを直接読み込む高速復元
- 検証済みのファイル名・バイト数・完全なSHA-256をJSONの検証記録として保存
- カメラ優先の既定値: **1 QR / frame・6 fps**
- 速度優先の **4 QR / frame** モード
- 画面撮影時の白飛びを抑える低輝度QR背景
- 対応端末ではカメラの露出補正を自動でマイナス方向へ調整
- メタデータ取得前に読めたデータブロックもCRC32確認後に仮保存
- コンパクトなメタデータQRを約2秒ごとに再挿入
- データブロックごとのCRC32検証
- 復元ファイル全体のSHA-256検証
- 効果がある場合のみQR化前にgzip圧縮
- 日本語 / 英語UIを1つのHTMLに内包
- スマートフォン前提のレスポンシブUI
- SVG favicon内包
- `qrcode` / `jsQR` をHTMLへ内包
- 単一HTMLと自己解凍HTMLの両方を生成可能

## クイックスタート

### Web版を使う

[デモを開く](https://ttomohisa.github.io/htmlapps-optical-file-camera/)だけで使えます。インストールやアカウントは不要です。

カメラ復元を使う場合は、ブラウザーから求められたカメラ権限を許可してください。

### 単一HTMLをビルドする

1. このリポジトリをダウンロードまたはcloneします。
2. Windowsで `build-standalone.bat` をダブルクリックします。
3. 初回ビルド時に `dependencies.json` で固定した依存ライブラリを取得します。
4. 生成された `dist/index.html` を開くか、好きな場所へコピーします。

自己解凍ビルドを明示的に無効化しない限り、`dist/index.self-extract.html` も同時に生成します。

Python、Node.js、ローカルWebサーバーは不要です。ビルドにはWindows PowerShellとWindows標準の `tar.exe` を使用します。

## 使い方

### 操作画面

Optical Fileは1 MiBまでのファイルを、動くQR（WebP）に変えて別の端末へ渡すアプリです。受け取る端末でもOptical Fileを開き、送り手の画面に表示したQRをカメラで読み取るか、保存したWebPを選ぶと、元のファイルに戻せます。

「渡す」で元のファイルを選ぶか枠にドロップし、すぐ下の「動くQRを作る」を押します。QR数やフレームレートを変える場合は、ボタンの下で設定できます。カメラや保存済みのWebPから読み取るときは「受け取る」を選びます。キーボードではタブにフォーカスし、← / → または Home / End で移動、Enter またはスペースで切り替えます。フォーカス移動だけではカメラは停止しません。

右上の **？** から「使い方と注意事項」を開けます。末尾の「アプリ情報」を開くと、バージョン、ライセンス、使用ライブラリ、生成日時（UTC）を確認できます。×、Esc、または背景を押すと閉じます。**EN / JA** を切り替えても選択中のファイルは変わりません。PCではフッターにもバージョンとリポジトリへのリンクがあります。

### 動くQRを作る

1. **渡す** を開きます。
2. **1 MiB以下**の元のファイルを選びます。
3. **動くQRを作る** を押します。通常は **カメラ優先：1個** と **6 fps** のままで使えます。
4. `.webp` を保存するか、別端末から読む場合は全画面表示します。

圧縮効果が十分にあるファイルは、QR化前に自動でgzip圧縮します。復元後は元ファイルのSHA-256と一致することを確認してから保存できるようになります。

### カメラで復元する

1. 受信側端末でOptical Fileを開きます。
2. **受け取る** に切り替えます。
3. カメラを開始し、カメラ権限を許可します。
4. 送信側端末でAnimated QRを全画面表示します。
5. QR全体がカメラのガイド内に収まるように合わせます。
6. 全ブロックの取得と検証が終わるまで表示したままにします。
7. 復元されたファイルを保存します。

カメラが見つからない、許可されていない、または使えない場合は「カメラを開始」の近くに原因に応じた案内が表示されます。直接解析に対応するブラウザーなら、下の欄から保存したWebPを選んで復元できます。

メタデータQRを読む前に取得できたデータQRも、CRC32が正しければ仮保存します。メタデータはアニメーション途中にも繰り返し入るため、先頭フレームまで1周待つ必要はありません。

### WebPファイルから直接復元する

1. **受け取る** を開きます。
2. 生成済みの `.webp` を選択します。
3. **WebPから復元する** を押します。
4. 全ブロックが揃い、SHA-256が一致したら元ファイルを保存します。

Animated WebPの直接解析にはブラウザーの `ImageDecoder` APIを使用します。未対応ブラウザーではカメラ復元を使うか、対応するChromium系ブラウザーを使用してください。

### 検証記録を保存する

復元に成功したら、**元のファイルを保存**の隣にある**検証記録を保存**を押します。`.verification.json`には、安全な保存名、実際のバイト数、検証済みの完全なSHA-256、アプリのバージョン、圧縮方式、転送バイト数とブロック数を記録します。元ファイルと検証記録は同じ検証結果から保存されます。リセットや別のWebPへの切り替えで結果が消去され、途中だった古い検証が後から結果を復活させることはありません。

元ファイルの内容、QRデータ、カメラ映像、セッションID、履歴は含みません。ただし、ファイル名やハッシュからファイルを特定できる場合があるため、共有前に内容を確認してください。チェックサムの一致は暗号化・認証・署名付き証明書ではありません。保存操作をしたときだけ端末内で生成し、アプリ内には記録を蓄積しません。

### 保存済みファイルを後で照合する

**受け取る**の下にある**保存済みファイルを照合**を開き、ファイルとOptical Fileのバージョン1形式の検証記録（.verification.json）を選びます。カメラやWebPは不要で、その場で復元しなくても使えます。検証記録とファイルのバイト数、SHA-256を照合します。ファイル名を変更していても照合できます。

一致しても送信者や検証記録自体の正しさは証明されません。信頼できる経路で入手した検証記録を使ってください。検証記録は16 KiB、照合するファイルは1 MiBまでです。選択内容や照合結果はブラウザー内で扱い、アプリには保存しません。

## カメラ読み取りのコツ

画面越しのQR読み取りは、画面の明るさ、反射、ピント、露出、角度、カメラ性能の影響を受けます。安定しない場合は次を試してください。

- まず **カメラ優先：1個** を使う
- Animated QRを全画面表示する
- 送信側画面と受信側カメラをできるだけ平行にする
- QR本体と余白までガイド内に入る距離まで少し離す
- 画面への強い映り込みを避ける
- 白飛びする場合は、利用可能ならアプリ内の露出補正を下げる
- 取りこぼしがある場合は数ループそのまま読み取らせる

カメラで読み取れるQR密度を優先するため、入力ファイルの上限は意図的に**1 MiB**にしています。

## リリース配布物

バージョンを上げた変更が `main` にマージされると、リリース用のビルドと検証が始まります。成功すると、そのマージコミットにタグを付け、通常版HTML、自己展開版HTML、配布ZIP、`SHA256SUMS.txt` を公開します。既存タグの付け替えや公開済みReleaseの上書きは行いません。PR作成だけでは公開されません。GitHub Pagesのデプロイは別のワークフローです。

## GitHub Pagesで公開する

このリポジトリには、単一HTMLをビルドしてGitHub Pagesへ自動デプロイするWorkflowが含まれています。

1. リポジトリ名を `htmlapps-optical-file-camera` としてGitHubへpushします。
2. **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選択します。
3. `main` へpushするか、Actionsから **Deploy standalone app to GitHub Pages** を手動実行します。
4. デプロイ成功後、`https://ttomohisa.github.io/htmlapps-optical-file-camera/` で利用できます。

`main` へのpushごとに `dist/index.html` と `dist/index.self-extract.html` をビルド・検証してから公開します。GitHub Pagesがまだ有効になっていない場合もビルド検証は実行され、Workflow summaryに初回設定手順が表示されます。

## 開発・ビルド構成

```text
.
├─ src/index.template.html          # アプリ本体テンプレート
├─ app.config.json                  # アプリ情報・ビルド設定
├─ dependencies.json                # 固定npm依存と内包対象
├─ build-standalone.bat             # Windows用ビルド入口
├─ build-standalone.ps1             # 単一HTMLビルダー
├─ scripts/
│  ├─ check-repository.ps1          # リポジトリ・ビルド検証
│  ├─ build-self-extract.ps1        # 自己解凍HTML生成
│  ├─ verify-standalone.ps1         # 単一HTML検証
│  └─ verify-self-extract.ps1       # 自己解凍HTML検証
├─ dist/
│  ├─ index.html                    # 生成される単一HTML
│  └─ index.self-extract.html       # 生成される自己解凍HTML
└─ .github/workflows/
   ├─ build-standalone.yml          # Pull Request時のビルド検証
   └─ deploy-pages.yml              # GitHub Pages自動デプロイ
```

### 依存ライブラリを更新する

`dependencies.json` のバージョンとアセットパスを更新してから、次を実行します。

```bat
build-standalone.bat
```

依存キャッシュを破棄して再取得する場合は次を実行します。

```bat
build-standalone.bat -ForceDownload
```

ビルド処理では自動的に次を行います。

- 固定したnpmパッケージのtarballを取得
- 指定した実行時アセットのみを抽出
- アセットを生成HTMLへ直接内包
- 依存パッケージとアセットのSHA-256をmanifestへ記録
- 未解決プレースホルダーや外部runtime script / stylesheet参照を検出
- Content Security Policyに `connect-src 'none'` が残っていることを検証
- 単一HTML、自己解凍HTML、各manifestを生成

## プライバシーとネットワーク通信

Optical Fileは、選択したファイルとカメラデータを端末内に留める設計です。

生成される単一HTMLのContent Security Policyには次が含まれます。

```text
connect-src 'none'
```

GitHub Pages版では最初のHTML取得に通信が必要ですが、読み込み後にアプリが選択ファイル、生成WebP、カメラフレーム、復元ファイルをアップロードすることはありません。

完全オフラインで使う場合は、ビルドした `dist/index.html` をローカルで開けます。ただしローカルファイルからのカメラ利用可否はブラウザーによって異なるため、**カメラ復元はGitHub PagesなどHTTPS環境での利用を推奨**します。

## データ形式と検証

Optical Fileは独自のAnimated QR転送形式を使用します。

- 必要に応じて元データをgzip圧縮
- データを番号付きブロックへ分割
- 各ブロックをCRC32で検証
- 復元に必要な情報をメタデータQRへ格納
- メタデータQRをアニメーション途中にも繰り返し挿入
- 復元後のSHA-256が元ファイルと一致した場合のみ完了

これらは欠落や破損の検出を目的としたもので、**暗号化ではありません**。認証付きの安全なファイル転送を置き換えるものではありません。

## 制限事項

- 入力ファイルは**1 MiB以下**です。
- Animated WebPは元ファイルよりかなり大きくなる場合があります。
- カメラ復元の成功率は、画面、カメラ、距離、ピント、露出、周囲の反射などに左右されます。
- カメラ利用にはブラウザーの許可が必要で、GitHub PagesなどHTTPS環境での利用が安定します。
- WebP直接復元には `ImageDecoder` によるAnimated WebPフレーム解析に対応したブラウザーが必要です。
- 生成したWebPは**暗号化されません**。WebPを入手した人は元ファイルを復元できます。
- 小容量ファイルを光学的に受け渡すためのツールであり、高速なネットワーク転送やUSB転送の代替ではありません。

## 依存ライブラリ

| ライブラリ | バージョン | ライセンス | 用途 |
| --- | ---: | --- | --- |
| qrcode | 1.4.4 | MIT | QRコード生成 |
| jsQR | 1.4.0 | Apache-2.0 | QRコード解析のフォールバック |

カメラ取得、WebP組み立て、ハッシュ計算、圧縮、復元処理はブラウザーAPIとアプリ側コードで実装しています。詳細は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。

## 関連ドキュメント

- [APP_SPEC.md](APP_SPEC.md) — アプリ・転送仕様
- [SECURITY.md](SECURITY.md) — セキュリティ情報
- [VERIFY_OFFLINE.md](VERIFY_OFFLINE.md) — オフライン動作の確認方法
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — サードパーティライセンス

## Contributing

不具合報告や機能提案はGitHub Issuesから歓迎します。開発時のガイドは [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## License

Copyright © 2026 ttomohisa

[MIT License](LICENSE) のもとで公開しています。

## 復元処理の自動回帰テスト

Node.js 22以上で `node --test scripts/restore-verification.test.cjs` を実行すると、合成データによる復元・検証記録のソースレベルテストを実行できます。`scripts/check-repository.ps1`では、ソースと生成済みHTMLに対するテスト、および通常版・自己解凍版のビルド検証を実行します。この検証コマンドにはNode.jsが必要ですが、通常の単一HTMLビルドとアプリ実行には引き続き不要です。ブラウザー、カメラ、QR画像、実際の光学転送はこのテストの対象外です。

`node --test scripts/dialog-scroll-lock.test.cjs` では、ダイアログ表示中の背景スクロール停止、閉じ方、盾アイコン、日英ヘルプの構造を確認します。`OPTICAL_TEST_HTML` で既存の通常版・自己解凍版HTMLを指定でき、標準検証ではソースと生成された両形式を確認します。実際のスクロール、画面内の配置、フォーカス動作はブラウザーで別途確認してください。

## バージョンとライセンス

ヘルプの「アプリ情報」で、このファイルの版、生成日時（UTC）、本体のライセンス全文とソースコードの入手先を確認できます。画面幅が820px以下のときも同じ場所から開けます。「バージョン情報をコピー」に含まれるのは公開ビルド情報だけです。入力内容やファイル名は含みません。同梱ソフトウェア・素材の利用条件は、各項目の原文と帰属表示をご確認ください。
