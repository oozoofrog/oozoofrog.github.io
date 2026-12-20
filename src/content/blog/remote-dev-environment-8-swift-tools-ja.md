---
title: "iPhone から自宅の Mac でアプリを設計・検証・実機インストールするまで：8つの自作 Swift ツールで組んだ5層のリモート開発環境"
summary: "自宅の Mac mini M4 Pro 1台と iPhone で Apple アプリをリモートで設計・テスト・観測・承認・インストールするために、1つのエージェントに広い権限を渡すのではなく、自作の Swift ツール8つを共同デザイン・ライブ UI、エージェント操作、ビルド・OTA インストール、ハードウェア監視、信頼・シークレットの5層に分けました。SwiftalPreview のゼロコピー遠隔プレビューパイプラインと Swiftail の Tailscale DERP リレー処理、ポートとプロトコルのつながり、まだ計測していない限界をまとめます。"
date: 2026-12-19 11:58:00 +0900
updated: 2026-12-20 12:00:00 +0900
public: true
categories: [AI, macOS, iOS]
tags: [Swiftal, Design Studio, Mac Pilot, GestureHub, BrowserHub, RemoteDebug, Cydeck, RemoteSudo, Swiftail, MCP, Japanese]
---

*言語：[韓国語](/blog/remote-dev-environment-8-swift-tools/) · [English](/blog/remote-dev-environment-8-swift-tools-en/) · [**日本語**](/blog/remote-dev-environment-8-swift-tools-ja/)*

自宅で起動したままの Mac mini M4 Pro 1台で macOS と iOS のアプリを作り、外出先では iPhone から作業を頼んで結果を確認しています。実際によく止まったのはコードの修正ではなく、デザインレビュー、シミュレーターでのテスト、機密性の高い操作の承認、実機へのインストールでした。これらを1つのエージェントに広い権限でまとめて任せる代わりに、自作の Swift ツール8つと共有暗号化トランスポートライブラリ Swiftail を5つの層に分けて配置しました。構成図とポート・プロトコル・MCP の接続、`SwiftalPreview` が画面収録権限や VNC なしで Mac の Metal UI を iPhone に送る仕組み、`Swiftail` が CGNAT やファイアウォール、モバイル回線の切り替えで Tailscale DERP リレーを使って接続を保つ方法、まだ計測していない限界を順に書いていきます。

## 1つのエージェントに権限を集めず、5層と8つのツールに分けました

すべてを1つのエージェントと1つの大きなツールに任せれば、最初のセットアップは簡単です。その代わり、そのツール1つで画面操作もシークレットの読み取りも端末へのインストール承認もできてしまいます。エージェントがミスをしたり誤った指示を受けたりしたときの影響範囲を小さくするには、できることをツール単位で分け、人が自分で承認すべき箇所を切り出す必要がありました。そこで、担当する責任を基準に5つの層を決めました。

この5層は、[Mac mini 한 대를 다섯 층으로 나눈 AI 에이전트 개발 환경](/blog/eyemac-5-layer-agent-dev-environment/)（韓国語のみ）の5層とは分け方の基準が違います。あちらはストレージ、ツールチェーン、MCP ブリッジ、エージェントランタイム、オーケストレーションのように、何がハードウェアのどこで動くかで分けています。この記事の5層は、エージェントと人がそれぞれ何をしてよいかで分けています。

<figure class="tech-diagram">
  <div class="tech-diagram__scroll" tabindex="0">
    <svg viewBox="0 0 960 640" role="img" aria-label="左は人が持つ iPhone、右は自宅の Mac mini M4 Pro（24 GiB）です。Mac には上から5つの層があります。L1 共同デザイン・ライブ UI は Design Studio、Swiftal、SwiftalPreview、L2 エージェント操作は Mac Pilot、GestureHub、BrowserHub、L3 ビルド・OTA インストール・レビューは RemoteDebug、L4 ハードウェア監視は Cydeck、L5 信頼・シークレット・リモート承認は RemoteSudo です。いちばん下の Swiftail 0.1.4 暗号化トランスポートと DERP リレーは、L1、L3、L5 のツールに組み込まれています。iPhone と各層は、ポート 4747→4748 と 4749、エージェント経由のチャット、itms-services、ポート 4751、ポート 49583 と RFB 3.8 でつながります。L5 は人だけが承認する層です。" fill="#1f1f1f" font-size="16">
      <defs><marker id="rdev-arrow-ja" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#1f1f1f"/></marker></defs>
      <rect width="960" height="640" fill="#fbf7ee"/>
      <text x="32" y="44" font-size="22" font-weight="700">iPhone から自宅の Mac mini へ</text>
      <rect x="32" y="70" width="180" height="510" rx="26" fill="#fffdf6" stroke="#1f1f1f" stroke-width="2"/>
      <text x="122" y="100" text-anchor="middle" font-size="18" font-weight="700">iPhone（人）</text>
      <g fill="#f1eadc" stroke="#1f1f1f" stroke-width="1.5"><rect x="44" y="118" width="156" height="50" rx="10"/><rect x="44" y="196" width="156" height="50" rx="10"/><rect x="44" y="274" width="156" height="50" rx="10"/><rect x="44" y="352" width="156" height="50" rx="10"/><rect x="44" y="430" width="156" height="50" rx="10"/></g>
      <g font-size="14" text-anchor="middle"><text x="122" y="148">デザインを遠隔操作</text><text x="122" y="226">チャットで作業依頼</text><text x="122" y="304">OTA 導入・レビュー</text><text x="122" y="382">Cydeck 画面の中継</text><text x="122" y="460">承認・Face ID</text></g>
      <rect x="330" y="70" width="600" height="510" rx="18" fill="none" stroke="#1f1f1f" stroke-width="2"/>
      <text x="350" y="100" font-size="18" font-weight="700">Mac mini M4 Pro · 24 GiB</text>
      <g stroke="#1f1f1f" stroke-width="1.5"><rect x="350" y="110" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="188" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="266" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="344" width="560" height="66" rx="10" fill="#fffdf6"/><rect x="350" y="422" width="560" height="66" rx="10" fill="#f3dfb4"/></g>
      <g font-size="17" font-weight="700"><text x="366" y="138">L1 共同デザイン・ライブ UI</text><text x="366" y="216">L2 エージェント操作</text><text x="366" y="294">L3 ビルド・OTA インストール・レビュー</text><text x="366" y="372">L4 ハードウェア監視</text><text x="366" y="450">L5 信頼・シークレット・リモート承認</text></g>
      <g font-size="15"><text x="366" y="162">Design Studio · Swiftal · SwiftalPreview</text><text x="366" y="240">Mac Pilot · GestureHub · BrowserHub</text><text x="366" y="318">RemoteDebug · ペアリングは人が承認</text><text x="366" y="396">Cydeck</text><text x="366" y="474">RemoteSudo · 承認は人だけ</text></g>
      <g fill="#d5e1e8" stroke="#7f97a8" stroke-width="1.5"><rect x="790" y="130" width="104" height="26" rx="13"/><rect x="790" y="286" width="104" height="26" rx="13"/><rect x="790" y="442" width="104" height="26" rx="13"/></g>
      <g font-size="14" text-anchor="middle"><text x="842" y="148">Swiftail</text><text x="842" y="304">Swiftail</text><text x="842" y="460">Swiftail</text></g>
      <g font-size="14" text-anchor="end" fill="#56675e"><text x="894" y="226">対象ごとの FIFO キュー</text><text x="894" y="382">応答は最大 4 KiB</text></g>
      <rect x="350" y="506" width="560" height="56" rx="10" fill="#d5e1e8" stroke="#7f97a8" stroke-width="1.5"/>
      <text x="630" y="530" text-anchor="middle" font-size="16" font-weight="700">Swiftail 0.1.4 · 暗号化トランスポート · DERP リレー</text>
      <text x="630" y="551" text-anchor="middle" font-size="14">RemoteDebug · RemoteSudo · Design Studio に組み込み</text>
      <g stroke="#1f1f1f" stroke-width="2" marker-start="url(#rdev-arrow-ja)" marker-end="url(#rdev-arrow-ja)"><line x1="202" y1="143" x2="348" y2="143"/><line x1="202" y1="221" x2="348" y2="221" stroke-dasharray="6 6"/><line x1="202" y1="299" x2="348" y2="299"/><line x1="202" y1="377" x2="348" y2="377"/><line x1="202" y1="455" x2="348" y2="455"/></g>
      <g font-size="13" text-anchor="middle"><text x="275" y="135">4747→4748 · 4749</text><text x="275" y="213">エージェント経由</text><text x="275" y="291">itms-services</text><text x="275" y="369">4751</text><text x="275" y="447">49583 · RFB 3.8</text></g>
      <text x="32" y="614" font-size="14" fill="#56675e">Swiftail 表示：その層のツールに Swiftail を組み込み · 破線：エージェント経由の経路 · 黄色の行：人だけが承認する層</text>
    </svg>
  </div>
  <figcaption>5つの層と iPhone 側の接点です。線の上の表記はポート番号やプロトコルで、Swiftail 表示のある層のツールは Swiftail を組み込み、同じ暗号化トランスポートと DERP リレーを使います。</figcaption>
</figure>

| 層 | ツール | バージョン | 役割 | エージェント側の接点 |
| --- | --- | --- | --- | --- |
| L1 共同デザイン・ライブ UI | Design Studio | `v0.3.0` | デザインの共同作業、デザイン環境のコンパイル、リンター | `sync-check`, `lint` |
| L1 共同デザイン・ライブ UI | Swiftal | `v0.23.0` | バックグラウンドレイアウトの Metal UI、`SwiftalPreview` | Swift パッケージ |
| L2 エージェント操作 | Mac Pilot (`mac-cu`) | `v3.2.0` | Mac デスクトップアプリの AX 操作 | MCP ツール4個 |
| L2 エージェント操作 | GestureHub | `v2.3.0` | シミュレーター・実機のマルチタッチ | MCP ドメインツール8個 |
| L2 エージェント操作 | BrowserHub | `1.0.0` 前 | ブラウザエンジンの統合 | `browser` ツール |
| L3 ビルド・OTA インストール・レビュー | RemoteDebug | `v0.2.0-87` | Debug ビルドの OTA インストール、レビュータブ | MCP ツール19個、`rd` |
| L4 ハードウェア監視 | Cydeck | `v1.16.0` | ハードウェアモニター、Metal HUD | MCP ツール14個 |
| L5 信頼・シークレット・リモート承認 | RemoteSudo | `v0.7.0` | シークレットの仲介、リモート承認、リモート画面 | MCP ツール15個 |
| 共有トランスポート | Swiftail | `0.1.4` | 純 Swift の tailnet ノード | L1・L3（0.1.3 固定）・L5 ツールに組み込み |

名前が似ているので、先に区別しておきます。**Swiftal** は、SwiftUI 風の DSL で画面を宣言し、Metal で描く macOS 向けの UI キットです。**Swiftail** は、Tailscale の tailnet ノードを純 Swift で実装したネットワークライブラリです。この記事では、Swiftal は画面を描くツール、Swiftail は端末間の暗号化通信を担うライブラリとして登場します。

embedded Go `tsnet` を Swiftail に置き換えた経緯は [33日間の記録](/blog/remote-mac-ai-trust-and-swiftail-ja/) に、Cydeck のベンチマーク方法は [AIStats から Cydeck へ](/blog/aistats-to-cydeck-stats-benchmark-ja/) に書きました。この記事では、その2本が扱っていない全体の構成とツール同士のつながりを扱います。

## 共同デザイン・ライブ UI 層は、デザインの決定をファイルに固定し、Mac の画面を iPhone に送ります

[Design Workbench](https://github.com/oozoofrog/design-workbench) の Design Studio（`v0.3.0`）は、デザイナーではない私がエージェントと一緒にサービス専用のデザイン環境を決めるための Mac・iPad・iPhone アプリです。Swift 6 だけで作っており、Node.js や npm への依存はなく、localhost の HTTP サーバーも立てません。Mac アプリはプロジェクトのファイルをプロセス内で直接読むので、リモートアクセスに開くローカルポートが1つ減ります。

共同デザインは4つの段階で進みます。Specimen で候補を比べ、`dw-draft://` スキームで実際のコンテンツが入った HTML の下書きを `WKWebView` に表示します。続いて SceneKit の3D段階を経て、Figma 級のベクター Canvas（`.dwcanvas`、`.design-env/canvas.json`）で仕上げます。決定を確定すると、Studio が `PRODUCT.md`、`DESIGN.md`、W3C DTCG 形式の `tokens.json` と `tokens.3d.json`、CSS・Tailwind v4、SwiftUI と `Assets.xcassets`、Three.js・RealityKit 向けトークン、プロジェクト専用のエージェントスキルをコンパイルします。決定的なリンター（`sync-check`、`lint`）は、コードが確定したトークンに従っているかを検査し、ずれていれば止めます。BrowserHub のメニューバーアプリも、すでにこのリンターでトークンを検査しています。

画面は [Swiftal](https://github.com/oozoofrog/Swiftal) `v0.23.0` で描きます。ビューの評価とレイアウトは専用の 4 MB スタックを持つ `swiftal.layout` シリアルスレッドで処理するので、メインスレッドはレイアウトを計算しません。通常の図形はインスタンス化した Metal SDF のユーバーシェーダー1つで描き、リアルタイムの数値テレメトリ波形は `GPURingStream` で GPU バッファに直接流し込みます。`GPURingStream` は数値を送るリングバッファであり、プレビュー映像を送るバッファではありません。README に載っているベンチマークは、Apple M4 Pro・macOS 27.2.1 で `-c release` ビルドを使い、グリッドのセル10,000個を即時生成した結果です。

| 実装（セル10,000個） | メインスレッド | 合計 | 備考 |
| --- | ---: | ---: | --- |
| Swiftal | 0.022 ms | 8.04 ms | 1 draw/frame、GPU 0.602 ms、パイプライン 3,819 FPS |
| AppKit/CALayer | 35.069 ms | 35.07 ms | |
| SwiftUI | 440.685 ms | 440.69 ms | |

### SwiftalPreview は画面収録権限や VNC なしで Mac の Metal ビューだけを iPhone に送ります

外出先で Mac のネイティブな Metal UI を確認して触りたいとき、VNC でデスクトップ全体を送ると帯域がかさみ、macOS の画面収録権限も必要になり、ほかのウィンドウや通知まで見えてしまいます。`SwiftalPreview` はこの無駄を避けるための仕組みです。`v0.15.0` で導入され、`v0.23.0` でゼロコピーの映像キャプチャと QUIC 転送を備えました。明示的に選んだ `SwiftalHostView` の Metal サーフェス1枚だけを送るため、ほかのウィンドウやメニュー、上に重なったネイティブのテキスト入力欄は Mac の外に出ません。画面収録権限は使わず、Design Studio のペアリング Hub 経路なら iOS の `NEPacketTunnelProvider` VPN 拡張も入れずに動きます。本番の `CydeckMenu` には `SwiftalPreview` をリンクせず、開発確認用の `CydeckPreview` だけを配信側として分けています。

`v0.23.0` のキャプチャ経路は送信側の CPU ピクセルコピーをなくし、動きが止まったときだけ可逆 LZFSE フレームで文字の輪郭を保ちます。

| キャプチャ経路 | バッキングストア構成 | 送信側 CPU コピー | 最大 FPS | エンコード |
| --- | --- | --- | --- | --- |
| `PreviewSurfaceTap` (`v0.23.0`) | `IOSurface` ベースの `32BGRA` `CVPixelBuffer`（`CVPixelBufferPool`、最小6枚、`inFlightLimit = 2`） | 0回 | 60 fps | `VideoToolbox` HEVC（8/14/22 Mbps）+ 150 ms 可逆 LZFSE（最大 4 MiB） |
| `PreviewFrameTap` (`.tcpLossless`) | 共有 `MTLBuffer` blit + CPU 行パディング除去 | フレームごとに CPU コピー | 15 fps | 可逆 LZFSE `CGImage`（最大 4 MiB） |

`PreviewSurfaceTap` は Liquid Glass、CRT、3D、パーティクルを通過した最終の Metal パスを `IOSurface` ベースの `32BGRA` `CVPixelBuffer` に直接描画します。続いて `LiveVideoSenderPipeline` がハードウェアの `VideoToolbox` HEVC（`RealTime = true`、B フレームなし、`MaxFrameDelayCount = 1`、`MaxKeyFrameInterval = 120`、解像度帯ごとの固定ビットレート 8/14/22 Mbps）でエンコードします。`maxInFlight = 2` の枠が埋まっているときはエンコード前に余剰フレームを落とし、GOP の参照チェーンを壊さないようにしています。非可逆圧縮では静止時の細かい UI 文字や細い枠線がにじみやすいため、動きが 150 ms 止まったら可逆 LZFSE の確定フレーム（最大 4 MiB）を1枚だけ送ります。単調増加の `generation` カウンターで古い確定フレームが新しい映像を上書きするのを防ぎます。iPhone 側では `VTDecompressionSession` が `IOSurface` に直接デコードし、そのまま `CALayer.contents` に割り当てます。

単体の `SwiftalPreview` の既定値は `.automatic` です。同じポートで QUIC（`NWProtocolQUIC`、ALPN `swiftal-live-q1`、TLS 1.3、新しいキーフレームで古い GOP ストリームを即座にキャンセルする `.perGOP` 単方向ストリームと確定フレーム用 `AUX1` ストリーム）と TCP（HKDF 方向別鍵の `ChaCha20-Poly1305` と `{"cap":"hevc1"}` アップグレード）の両方を受け付けます。Design Studio では QR コードでポート `4747` のペアリングを済ませたあと、ポート `4748` のペアリング Hub API・SSE・ライブプレビュートンネルを使います。対象を選ぶと `POST /v1/hub/live-preview/start` が `CydeckPreview` などの `.json` を `.request` にアトミックにリネームして確保し、TTL 120秒で1回限りの 32バイト（64桁 hex）peer 拘束 `tunnelToken` を発行して `POST /v1/hub/live-preview/tunnel` でつなぎます。ただし `.inProcess` の `Swiftail` は生の UDP QUIC ではなく TCP の `ByteStreamConnection` ストリームしか提供しないため、ペアリング Hub `4748` は iOS VPN 拡張なしの代わりに `PreviewLiveSession(transport: .tcpVideo)` で `.tcpVideo` を使います。ポート `4749` は RemoteSudo が承認するリモートペアリングと復旧の経路で、ポート `4751`→`127.0.0.1:54751` は一時的な Cydeck ライブビュー中継です（この経路の iOS 単体クライアント `LiveRelayClient` は OS の `NWConnection` を使うため、端末側の tailnet ルーティングが必要です）。バージョンの所在にも注意が必要です。`Swiftal` `v0.23.0` はタグ付きのリリースですが、Design Studio のペアリング `HubLivePreview` と `.tcpVideo` への切り替えは、タグ `v0.3.0`（ビルド18）上のローカル `design-workbench` 作業ツリー（ビルド21）にまだ未コミットのまま置かれています。

タッチ入力もプロセス内だけで完結します。iPhone の `LiveTouch` はアスペクト比を保ったレターボックス矩形内のタッチだけを正規化座標 `[0, 1]` × `[0, 1]` に変換し、タップ（8 pt 未満、0.4秒未満）、スクロール（0.4秒未満で 8 pt 以上移動）、ドラッグ（0.4秒以上保持してから 8 pt 以上移動）を JSON の `LiveEvent` 形式（全6種の `down`、`drag`、`up`、`hover`、`leave`、`scroll` のうち `hover` は macOS ビューアー専用で iPhone からは送出せず、最大 4,096 B、送信キュー最大 256件）で送ります。Mac 側では `LiveInput.apply(_:to:)` が `SwiftalMetalView` と `SwiftalEngine` のハンドラー（`setGlassPointer`、`handleTap`、`handlePointer`、`handleHover`、`handleScroll`）を直接呼びます。`CGEvent` を一切生成しないため、Mac の物理マウスカーソルやほかのウィンドウのフォーカスを奪いません。

## エージェント操作層は、Mac アプリ、Apple 端末、ブラウザを3つのツールに分けます

操作対象ごとに、入力経路もリスクも違います。Mac アプリはアクセシビリティ（AX）API で、シミュレーターと実機は Xcode と同じ入力経路で、Web ページはブラウザエンジンで扱います。3つを1つのツールに入れると、そのツールの権限が3つの領域すべてに広がるため、ツールを3つに分けました。3つのツールは、バックグラウンド優先の実行、対象ごとの FIFO キュー、人だけが越えられる境界という原則を共有しています。

### Mac Pilot は Mac のデスクトップアプリだけを操作します

[Mac Pilot](https://github.com/Froloth/mac-pilot)（`mac-cu` `v3.2.0`、GPL-3.0）の MCP ツールは `get_app_state`、`act`、`browser`、`tutor` の4つです。入力はまず AX でバックグラウンドから試みます。`InputSafety` は人が操作を引き取るとエージェントの入力を止め、`Esc` を2回押すと緊急停止します。`ElementGuard` と AX の読み戻し（readback）で、入力の対象と結果を確認します。

Mac Pilot は外部にテレメトリを送りません。`v3.0.0` で OpenAI の `decide` ツールと `verify` 引数を削除しました。OS のセキュリティ画面、システム設定、認証情報のシート、RemoteSudo の Mac UI は、入力の前に拒否します。`tutor` は自分ではクリックも入力もせず、人が操作すべき位置を画面に示すだけです。リモート承認は RemoteSudo を通じて受けますが、使えるのは Apple 署名のビルドだけです。ローカルのコンパニオンプロセスとは、単方向の Companion Protocol v1（`companion-v1.sock`）で通信します。シミュレーターと端末の操作は Mac Pilot `v2.0.0` で GestureHub に分離し、Mac Pilot `v2.3.0` で自動の引き継ぎを加えました。

### GestureHub は Xcode シミュレーターと実際の Apple 端末を担当します

[GestureHub](https://github.com/Froloth/GestureHub)（`v2.3.0`、GPL-3.0、macOS 26 以降）は、Xcode シミュレーター、実際の Apple 端末、31本のボーンで折りたためる3Dの `iPhone Duo` ステージを扱います。`iPhone Duo` のライブ画面は0.05 msのゼロコピーで更新します。シミュレーターの2本指の制限を超えて、最大10本指のマルチタッチを送れます。

テストを繰り返すための機能もあります。CPU 0%でシミュレーターを `freeze`/`thaw` するのにかかる時間は10 ms未満で、APFS CoW スナップショットで状態を巻き戻します。Mach-O の `LC_UUID` を使うインストールキャッシュは5 ms未満で、Vision OCR で文字を見つけて0.26秒でタップします。プロキシなしで `URLSession` の応答を差し替えるモック、Speedscope 形式の CPU プロファイラー、HIG 基準の `ax audit`、Safari なしで `WKWebView` を調べるインスペクター、`SensorReplay` SDK も入っています。MCP v2 はドメインツール8個にまとめられ、旧来のツール41個よりツールスキーマが48%小さくなりました。Web Hub（`gesturectl serve`）と `gesturectl-remote` を使えば、ブラウザやほかの OS からも操作できます。

### BrowserHub はブラウザの経路を1か所に移している途中です

[BrowserHub](https://github.com/Froloth/BrowserHub)（GPL-3.0）は、`docs/agent-browser-plan` ブランチで `mac-cu` のブラウザ経路3つ（`apple_events`、`extension`、`devtools`）と `FrolothBrowser` を統合しています。`FrolothBrowser` からは、`automated_chrome` エンジン、`@eN` のスナップショット参照、人が操作権を引き取る `t`/`h` の切り替え、ネイティブのピクセルポータル `ABPortal` を取り込みました。`chromium` と `webkit` のエンジンは実験段階です。1つのデーモンがエンジンごとに FIFO の書き込みキューを持ち、`Runtime.enable` は呼びません。メニューバーアプリのトークンは Design Workbench のリンターで検査します。まだ `1.0.0` 前なので、README もそれまでは `mac-cu` の `browser` ツールを使うよう案内しています。

## ビルドのインストールとハードウェアの観測は、RemoteDebug と Cydeck が分担します

[RemoteDebug](https://github.com/oozoofrog/remotedebug)（`v0.2.0-87`、MIT）は、Mac のメニューバーアプリと、iPhone・iPad のユニバーサルアプリ2つ（`RemoteDebugPhone`、`RemoteDebugVPN`）で構成されています。エージェントが Mac で Debug ビルドを公開すると、iPhone アプリが `itms-services` で OTA インストールします。このインストール経路は、アプリに組み込んだ Swiftail と自動 VPN が開きます。iPhone と Mac が同じ Wi-Fi にいれば、Bonjour（`_remotedebug._tcp`）で互いを見つけ、公開鍵をピン留めした TLS 1.3 で直接つなぎます。

エージェント側の接点は、README の時点で MCP ツール19個と `rd` CLI です。私の環境に実際につながっている MCP スキーマには `remotedebug_feedback_checklist` と `remotedebug_feedback_issue` が加わり、21個あります。ペアリングを承認できるのは人だけです。鍵を含まない招待リンクと6桁の確認コードを使い、信頼済みの端末から承認するときは Face ID、Touch ID、または端末のパスコードを求めます。エージェントは保留中のリクエストを一覧表示したり拒否したりできますが、確認コードは受け取れません。

新しいビルドの通知は APNs のインラインアクションで届きます。README には、この動作を実際の iPhone で確認したと書かれています。`RemoteDebugFeedback` は診断情報を暗号化した `.afdiag` ファイルとして Mac に届けます。iPhone の **검토**（レビュー）タブは、エージェントが出した下書きに対して人が選んだチェックリストと選択肢を Mac のエージェントに返します。返答は Mac のループバックアドレスにしか届かない Webhook で渡し、人の代わりに決めるツールはエージェントに与えていません。

[Cydeck](https://github.com/oozoofrog/cydeck)（`v1.16.0`、MIT、旧名 AIStats、リポジトリ `aistats`）は、Swiftal `v0.23.0` の純 Metal で描くハードウェアモニターです。`INTERNAL` の断面ビュー、TCC の許可ダイアログが出ない外部デバイス用の6枠（`IMPLANTS`）、`SCAN`・`TRACE`・`ORPHAN` の各ビューがあります。孤児プロセスの終了は、UI で人が確認してから実行されます。`cydeck mcp` はローカル MCP ツールを14個提供します。応答は1件あたり最大4 KiBで、`since` カーソルを渡すと変わった値だけを返すため、エージェントが同じ状態を何度読んでもトークン消費が増えにくくなっています。本番の `CydeckMenu` には `SwiftalPreview` をリンクしておらず、`aistats` 自体も Swiftail には直接依存しません。開発用の画面中継（`--cydeck-relay`、ポート `4751`）は Design Studio の Swiftail リスナーと RemoteSudo を経由して iPhone に届きます。

Stats `v3.1.4` との比較結果は [以前の記事](/blog/aistats-to-cydeck-stats-benchmark-ja/) にあります。改名前の Swiftal `0.6.0` ベースのビルドと Stats をそれぞれ単独で15秒間計測したところ、メニューバーのみの Cydeck は CPU 0.73%、Physical Footprint 46 MB、Stats は CPU 4.21%、Physical Footprint 74 MBでした。`v1.0.0` 以降のバージョンでは、この比較をやり直していません。

## 信頼境界の層では、RemoteSudo が承認を集め、Swiftail が通信を運びます

[RemoteSudo](https://github.com/Froloth/RemoteSudo)（`v0.7.0` ビルド66、MIT、旧名 `kc-secret`、`FrolothRemote`）は、`remote-sudo` と `kc-secret` の2つの CLI を提供します。15個の MCP ツールは、どれもシークレットを平文で返しません。`kc-secret run` のブローカーはシークレットを渡してコマンドを実行し、出力に現れた値を `[REDACTED]` で隠します。CLI とデーモンは、`LOCAL_PEERTOKEN` と `SecCodeCopyGuestWithAttributes` で互いのプロセスを確認します。

Mac がロックされると、キャッシュしていた鍵を消します（Zero-Key-When-Locked）。ロック中にリモート承認が来た場合は、承認した端末が要求された項目の鍵だけを RFC 9180 HPKE で封をして Mac に送ります。承認は Any-One-Device-Wins 方式です。`RemoteSudoMac`、`RemoteSudoIOS`、単独で動く `RemoteSudoWatch`、FIDO2 WebAuthn のパスキーセッションに承認リクエストを同時に送り、最初に届いた有効な決定を採用します。リクエストは CloudKit Private DB と組み込みの Swiftail P2P で届けます。エージェントには期限付きの capability lease で権限を貸し、外部の人には一度きりの E2EE Sealed Drop で値を渡します。

リモート画面は Tailscale 上の RFB 3.8 ARD で見ます。リモートディスプレイの解像度は TCP `49583` で切り替えます。このリクエストにはペアリング済みの鍵による署名が必要で、30秒以内に確定しなければ元の解像度に戻ります。Mac Pilot のリモート承認、Design Studio（`4749`）と Cydeck（`4751`）のペアリングと中継、Xcode MCP のフォルダアクセス許可などのホストゲート承認も、すべて RemoteSudo を通ります。承認の窓口が1つなので、人が確認する画面も1つで済みます。

### Swiftail は DERP リレーでモバイル回線やファイアウォール越しでも接続を維持します

[Swiftail](https://github.com/oozoofrog/Swiftail)（`0.1.4`、BSD-3-Clause）は Swift 6 の strict concurrency で書かれ、サードパーティのパッケージも C のコードも使っていません。Noise ts2021、WireGuard、DERP、STUN/disco、`SwiftailNetstack`、`utun`、MagicDNS、ACME DNS-01、Tailnet Lock まで、すべて Swift で実装しています。RemoteDebug、RemoteSudo `v0.7.0`、Design Studio `v0.3.0` がこのライブラリを組み込み、同じ暗号化メッシュのトランスポートを使います。Go の `tsnet` から Swiftail に移した判断と、その後の計測は [33日間の記録](/blog/remote-mac-ai-trust-and-swiftail-ja/) にあります。

DERP リレーの扱いは補助的な保険ではなく、接続を成り立たせる土台です。Design Studio が Mac と iPhone の両方に Swiftail を `.inProcess` で組み込むと、iOS の `NEPacketTunnelProvider` VPN 拡張が不要になり、iOS で同時に動かせる VPN が1つだけという制約とぶつかりません。一方で RemoteDebug は iOS では、Safari や `itms-services` からポート `443` へ OS レベルで到達する必要があるため、あえて `.utun` を使います。`.inProcess` では OS の Tailscale デーモンが動いていないため、アプリ内の `TailnetNode` 自身が通信事業者の CGNAT、対称型 NAT、UDP を塞ぐカフェや職場のファイアウォール、IPv6 専用＋CLAT のモバイル回線（`pdp_ip0`）、Wi-Fi とモバイル回線の切り替えを乗り切る必要があります。

コールドスタートでは最初から DERP（外向きの TLS ポート `443`、`GET /derp HTTP/1.1`、`Upgrade: DERP`）でデータを送り始め、並行して STUN（`3478`）と disco（`Ping`、`Pong`、`CallMeMaybe`）で直接の UDP 経路を探します。実際の tailnet での 100 MiB 転送ログにも `"relayed for the first 3 seconds and then direct"` と記録されています。UDP の `Pong` で候補を検証すると、`PeerPathState` が `bestAddr` を昇格し、`trustDuration = 6.5 s`、`heartbeatInterval = 3 s` で UDP 専用に切り替えます。6.5秒で信頼が切れると `planSend` が UDP と `homeDERP` の両方へ二重送信しながら再探索し、`pingTimeout = 5 s` を過ぎても応答がなければ `bestAddr` を消して DERP 専用に戻ります。Wi-Fi とモバイル回線の切り替えや機内モード解除時には、ホストアプリが `setDefaultInterface(_:)` を呼びます。すると `DefaultLink` が既定インターフェースのアドレスを確認して古い DERP 接続を閉じ、新しい物理インターフェースで `homeRegion` を開き直し、UDP を再バインドして直接経路の信頼を破棄したうえで、バックオフなしで control を再接続します。

この仕組みは iPhone 14 Pro の実機モバイル回線で確かめました。初期の単一 IPv4 による DERP 接続試行は、`supportsIPv4=false`、`supportsIPv6=true`、`192.0.0.x` CLAT の環境で 66秒間に HTTPS プローブ 18/18件がすべて失敗しました。IPv4 と IPv6 を並列に試行するように直すと、同じ秒のうちに DERP リージョン7につながり、約4秒で HTTPS プローブが復旧しました（リレー経由の初回成功 0.26秒、76秒間で連続 59/59件成功）。CLAT 越しの直接 UDP は5秒後に確立しました。Wi-Fi からモバイル回線、モバイル回線から Wi-Fi への切り替えは約4秒、機内モード解除から `en0` への復帰は約2秒で戻りました。

DERP 経由でもエンドツーエンド暗号化はモジュールの依存関係によって保たれます。`SwiftailDERP` は `SwiftailWireGuard` も `SwiftailEngine` も import しません。`WireGuardDevice` がすべての IP パケットを `Noise_IKpsk2_25519_ChaChaPoly_BLAKE2s`（`CryptoKit.ChaChaPoly.seal`）で封印してから、`Magicsock` が不透明な暗号文を `DERPConnection.send`（TLS `443` 上の `[0x04] || len || 32B peer NodePublicKey || ciphertext`）へ渡します。そのため DERP リレーサーバーに見えるのはノードの公開鍵、フレーム長、パケットのタイミングだけで、平文の IP ヘッダー、ポート、ペイロードは見えません。

### Swiftail 0.1.4 の DERP アウトボックスバッチ処理でループバック処理量が2.75倍になりました

Swiftail `0.1.4` は、リージョンごとの DERP 書き込みを `DERPOutbox` のバッチ（最大 32 データグラム／64 KiB の TLS 書き込み）にまとめます。接続中はバースト時に古いパケットを捨てずバックプレッシャーで待ち、リンクが閉じたときは 5秒待たずに容量待機をすぐ解除します。受信イベントも1回のパスでまとめて取り出します。

ローカルのループバック Go `tailnet` ハーネス（12コア Apple Silicon Mac、`SWIFTAIL_RUN_BENCHMARKS=1`、`swift test -c release`、`bytes+sha256-ok` を確認した 100 MiB ペイロード、交互実行5回の中央値、`swift-to-go`、`setNeverDirectUDP(enabled: true)` による DERP 専用条件）で測った結果は次の通りです。

| 段階（DERP 専用 100 MiB） | スループット | 所要時間 | CPU 時間 |
| --- | ---: | ---: | --- |
| ベースライン（`S2(b)` off） | 38.01 MiB/s | 2.631 s | Swift CPU 6.86 s |
| `BinaryCoding` + `S2(b)` SACK + RFC 3042 | 44.49 MiB/s | - | - |
| `0.1.4` DERP バッチ処理 | 104.50 MiB/s | 0.957 s（0.947〜0.961 s） | Swift CPU 1.99 s |
| 同一実行の `go-to-go` 対照群 | 107.52 MiB/s | 0.930 s | Go CPU 6.94 s（Go ハーネス全体のプロセス） |

スループットは2.75倍に上がり、Swift CPU 時間は3.45分の1に減って、同一実行の `go-to-go` 対照群（107.52 MiB/s、0.930 s）に迫りました。ただし Go CPU 6.94 s は Go ピア2台とローカル DERP サーバーをすべて含んだ Go ハーネス全体のプロセス時間なので、単一ピアの Swift CPU 1.99 s と単純には比べられません。また RemoteDebug と Design Studio は現時点で Swiftail `0.1.3` に固定されており、`0.1.4` の DERP バッチ処理は Swiftail 本体には入っていますが両アプリにはまだ組み込まれていません。

| ポート・名前 | 通信方式 | 関連ツール | 用途 |
| --- | --- | --- | --- |
| `4747`→`4748` | Swiftail、一度きりの QR ペアリング | Design Studio | QR 読み取り後のプロジェクト・キャンバス通信とペアリング `SwiftalPreview` `.tcpVideo` トンネル |
| `4749` | RemoteSudo のペアリング招待 | Design Studio | 信頼済み iPhone からのリモートリクエスト |
| `4751`→`127.0.0.1:54751` | RemoteSudo の中継 (`--cydeck-relay`) | Cydeck, Design Studio | Cydeck の Metal 画面の中継 |
| TCP `49583` | ペアリング鍵による署名 | RemoteSudo | ディスプレイ解像度の切り替え、30秒未確定で自動復帰 |
| RFB 3.8 (ARD) | Tailscale | RemoteSudo | リモート画面 |
| `_remotedebug._tcp` | Bonjour、ピン留めした TLS 1.3 | RemoteDebug | 同じ Wi-Fi での直接接続 |
| `itms-services` | Swiftail、自動 VPN | RemoteDebug | Debug ビルドの OTA インストール |
| `companion-v1.sock` | ローカルの Unix ソケット、単方向 | Mac Pilot | Companion Protocol v1 |
| ループバック Webhook | Mac のループバックアドレスのみ | RemoteDebug | レビュータブの決定の返信 |
| TCP `443` | TLS (`Upgrade: DERP`) | Swiftail | コールドスタート・フォールバック・UDP 遮断経路用の DERP リレー |
| UDP `3478` | STUN | Swiftail | 外部エンドポイント探索とホーム DERP の遅延計測 |

## まだ計測していないことと限界

- BrowserHub はまだ `1.0.0` 前で、`docs/agent-browser-plan` ブランチで機能を移している途中です。README は `1.0.0` が出るまで `mac-cu` の `browser` ツールを使うよう案内しています。
- `SwiftalPreview` が送れるのは `SwiftalHostView` の Metal サーフェス1枚だけです。任意の AppKit/SwiftUI アプリ、デスクトップのピクセル、メニュー、上に重なったネイティブのテキスト入力欄は映りません。入力も単一ポインターのみで、マルチタッチ・ピンチ、右クリック、キーボード／IME、リモート側のビューポートや DPR のリサイズには対応せず、比率が合わない画面はレターボックスになります。
- iOS の `SwiftalPreview` はフォアグラウンド専用です。バックグラウンドに移ると `PreviewLiveSession` が終了し、`IOSPairedHubClient` は 15秒の猶予のあとに `.inProcess` の Swiftail を止めます。1人のビューアーあたり最大 15分で、HEVC ビットレートは輻輳連動の ABR がない 8/14/22 Mbps 固定です。Design Studio のペアリング `HubLivePreview` と `.tcpVideo` への切り替えはタグ `v0.3.0`（ビルド18）上のローカル `design-workbench` 作業ツリー（ビルド21）にあり、ペアリング Hub `4748` は QUIC の GOP 単位のストリーム分離がない TCP ストリームで動きます。一時的な Cydeck 中継 `4751` は iOS 側で端末の tailnet ルーティングが必要です。
- `SwiftalBench --preview` と `--video` のループバック数値、実際の Wi-Fi・Tailscale 直接 UDP・モバイル回線 DERP での FPS、iPhone のタッチから描画までの遅延、iPhone のバッテリーとメモリの消費量は計測していません。
- Swiftail `0.1.4` は1.0未満のバージョンで、非公式の Tailscale control プロトコルを実装しており、独立した人間のセキュリティ専門家による監査を受けていません（2026年11月17日に AI 支援のレビューを終えただけです）。RemoteDebug と Design Studio は現時点で `0.1.3` を固定しているため、`0.1.4` の DERP バッチ処理はまだ入っていません。
- Swiftail の外側の UDP と STUN は IPv4 専用なので、CLAT のない純粋な IPv6 専用モバイル回線では IPv6 TCP `443` の DERP にとどまります。UDP/STUN が遮断されたときの HTTPS 遅延計測はなく、ホストアプリ側で `setDefaultInterface(_:)` を呼ぶ必要があります。本番 WAN 上の Tailscale DERP スループット、`go-to-swift` と双方向の DERP 専用 100 MiB 転送、`0.1.4` 以降の実機モバイル回線での再計測はまだ行っていません。
- Cydeck と Stats `v3.1.4` の比較（0.73%・46 MB 対 4.21%・74 MB）は、改名前の Swiftal `0.6.0` ベースのビルドをそれぞれ単独で15秒間計測した値です。`v1.16.0` を含む `v1.0.0` 以降のバージョンは、Stats と比較し直していません。
- Swiftal のセル10,000個のベンチマーク（メインスレッド0.022 ms）は、Apple M4 Pro・macOS 27.2.1 で `-c release` を使って計測した README の1台だけの結果です。ほかのアプリやハードウェアで同じフレーム時間を保証するものではありません。
- RemoteDebug の README は、VPN の自動オン・オフ、同一ネットワークでの直接接続の一部の項目、2つの iOS アプリ（`RemoteDebugPhone`・`RemoteDebugVPN`）間の VPN 切り替えを、実際の iPhone ではまだ確認していない項目としています。APNs のインラインアクションは実際の iPhone で確認しています。
- メモリ24 GiBの M4 Pro で8つのツールをすべて同時に動かしたときの合計メモリ、iPhone のバッテリー消費、エンドツーエンドの遅延は計測していません。

## ほかの環境にも持ち込める3つの境界ルール

1. 操作対象ごとにツールを分けます。対象ごとに入力経路とリスクが違うので、1つのツールの権限がほかの対象に広がらないようにします。同じ対象を複数のエージェントが使う場合は、対象ごとの FIFO キューで順番を決めます。
2. 承認とペアリングは、人の端末の上でしか完了しないようにします。エージェントはリクエストを作り、保留中の一覧を読めますが、確認コードを受け取ったり人の代わりに承認したりはできません。RemoteDebug の6桁の確認コードと、RemoteSudo の Any-One-Device-Wins 承認がこのルールに従っています。
3. エージェントが受け取る値の形と大きさを、ツールの側で制限します。シークレットは平文ではなく lease と `[REDACTED]` の出力で、ハードウェアの状態は4 KiBの上限と `since` の差分で渡します。
