# 消えるマルバツ

ブラウザで遊べる静的Webゲームです。

## ゲーム内容

- 「一人で遊ぶ」と「二人で遊ぶ」
- 一人用は先攻・後攻を選択可能
- CPU難易度は「かんたん」「ふつう」「むずかしい」の3段階
- 「消える」と「消えない（通常ルール）」を選択可能
- 消えるルールでは、自分の4個目を置く瞬間に一番古いコマが消える
- スマートフォン対応、盤面サイズ固定
- 「三目並べ」で検索されることを意識したページタイトルと説明文
- 遊び方・よくある質問を独立ページ化し、トップページから内部リンク
- 盤面下の「新規ゲーム」で、ページを移動せず対戦をやり直せる
- 別ページに6×6盤面の「五目並べ」を追加
- 五目並べの消えるルールは、6個目を置くと一番古いコマが消える
- `gravity.html` に4×4×4の立体四目並べを追加
- 立体四目並べは白黒の玉が重力で下から積み上がり、空間の直線に4つ並べると勝利
- 立体盤はドラッグ回転、棒または4×4の選択盤から玉を入れられる
- Three.js 0.180.0とOrbitControlsを`vendor/`へ同梱

## ローカルで確認

このフォルダで次を実行します。

```sh
python3 -m http.server 8123
```

ブラウザで `http://127.0.0.1:8123` を開きます。

## GitHubからCloudflare Pagesで公開

このプロジェクトはGitHubの`eitarok/marubatsu-game`とCloudflare Pagesを接続しています。

- GitHubの`main`ブランチへプッシュすると、Cloudflare Pagesが自動で再公開します。
- フレームワークは使用していません。
- ビルドコマンドとビルド出力ディレクトリは空欄で公開します。
- 公開URL: https://marubatsu-game.pages.dev

### English version

- Main game: https://marubatsu-game.pages.dev/en/
- Vanishing Five in a Row: https://marubatsu-game.pages.dev/en/five.html
- 3D Connect Four: https://marubatsu-game.pages.dev/en/gravity.html

手動で接続する場合は、Cloudflareの「Workers & Pages」から「Pages」→「Import an existing Git repository」を選び、`eitarok/marubatsu-game`を指定します。

`marubatsu-cloudflare.zip`は、GitHubを使わずにファイルを直接アップロードする場合のバックアップです。

## 広告を掲載する前に

現在の広告欄は配置確認用です。Google AdSenseなどの審査に通ったあと、発行された広告コードとサイト運営者情報・連絡先を追加してください。プライバシーポリシーも、実際に使用する広告・アクセス解析サービスに合わせて更新します。
