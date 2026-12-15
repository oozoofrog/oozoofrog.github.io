---
title: "AIStats から Cydeck へ：純 Metal 化で HUD の CPU 負荷を下げ、Stats v3.1.4 と単独起動で比べた結果"
summary: "Mac のハードウェアモニター AIStats を Cydeck に改名した理由と、v1.0.0 の外部デバイス枠をまとめました。Swiftal 0.5.0・0.6.0 で描画を純 Metal に移して HUD の CPU 使用率を68.2%下げ、Stats v3.1.4 と片方ずつ15秒間計測した結果、メニューバーのみの Cydeck は CPU 平均0.73%、Stats は4.21%でした。計測していない項目も分けて書いています。"
cover:
  src: /assets/images/posts/aistats-to-cydeck/cydeck-app-icon.webp
  alt: Cydeck のアプリアイコン
date: 2026-12-15 11:58:00 +0900
public: true
categories: [macOS, Metal, AI]
tags: [Cydeck, AIStats, Swiftal, Metal, MCP, Benchmark, Stats, Japanese]
---

*言語：[韓国語](/blog/aistats-to-cydeck-stats-benchmark/) · [English](/blog/aistats-to-cydeck-stats-benchmark-en/) · [**日本語**](/blog/aistats-to-cydeck-stats-benchmark-ja/)*

AIStats は、Mac のハードウェアの状態をメニューバーに表示し、同じ情報をローカルの MCP サーバー経由で AI コーディングエージェントにも渡すアプリです。`v0.9.0` では X-Ray HUD を表示しておくだけで CPU を18〜20%使っていたため、レンダリングエンジンの Swiftal を `0.5.0`、`0.6.0` と更新しながら描画を純 Metal に移しました。そのうえで Stats `v3.1.4` と片方ずつ起動して15秒間計測すると、メニューバーのみの Cydeck は CPU 平均0.73%で、Stats の4.21%より83%低い結果でした。途中で名前を Cydeck に変えています。最新リリースは [`v1.0.0`](https://github.com/oozoofrog/cydeck/releases/tag/v1.0.0)、紹介ページは [oozoofrog.dev/cydeck](https://oozoofrog.dev/cydeck/) です。

## AIStats を Cydeck に改名し、v1.0.0 で外部デバイス用の6枠を載せました

改名の理由は、名前による誤解です。`AIStats` という名前だと、[`exelban/stats`](https://github.com/exelban/stats) のフォークや、よくある AI ダッシュボードだと受け取られるおそれがありました。実際のアプリは、純 Metal で描く X-Ray HUD とベゼルレスの CRT パネルを持つハードウェアモニターです。そこでサイバーデッキ（Cyberdeck）から取った **Cydeck** を新しい名前にしました。リポジトリも `oozoofrog/aistats` から [`oozoofrog/cydeck`](https://github.com/oozoofrog/cydeck) に移しています。ライセンスは MIT で、データはすべてローカルで処理し、テレメトリは一切送信しません。

`v1.0.0` には、外部デバイスを一覧できる Ripperdoc Implants Bay が入っています。メインパネルのインプラントタブで、外部デバイスを6つの枠に分けて表示します。枠の名前は `TB5 DOCK`、`OPTICS`、`AUDIO`、`STORAGE`、`LINK`、`UPLINK` です。デバイスの検出には IOKit、CoreGraphics、CoreAudio、FileManager しか使わないので、macOS のプライバシー権限（TCC）の許可ダイアログは出ません。ターミナルからは `cydeck devices` で同じ一覧を確認できます。AI コーディングエージェントは、ローカル MCP ツールの `get_external_devices` で同じ情報を受け取ります。この MCP サーバーには `get_system_stats` や `get_top_processes` などのツールもあり、レスポンスを1件あたり `4 KiB` 以内に抑えてエージェントのトークン消費を減らしています。

UI は英語と韓国語に対応しています。ローカライズキーは306個で、パネル幅320pt〜440ptのどの幅でも両言語のレイアウトがそろっています。

<figure class="screen-figure">
  <img src="/assets/images/posts/aistats-to-cydeck/concept-b-flow-mockup.webp" alt="内部案 Concept B のデザインモックアップで、HUD からメインパネルへの4段階の遷移を示しています。左から、細いバー状の Minimal Strip、ファンの絵が入った X-Ray HUD、Internal タブのメインパネル、Implants タブの Ripperdoc Bay の4段階が、同じ CPU・GPU・MEM のタイルを共有しながら大きくなっていきます。パネル下部には Cydeck v0.11.2 と表示されています。" width="1520" height="920" loading="lazy" decoding="async" />
  <figcaption>HUD からメインパネルへ同じ要素を共有したまま移る4段階の遷移を設計したときのデザインモックアップ（内部案 Concept B）です。フッターのバージョンは <code>v0.11.2</code> で、<code>v1.0.0</code> の実行画面をキャプチャしたものではありません。</figcaption>
</figure>

<figure class="screen-figure">
  <div class="screen-figure__pair">
    <img src="/assets/images/posts/aistats-to-cydeck/panel-normal-en.webp" alt="英語 UI のメインパネル、Internal タブ。中央の Mac mini の断面図を、CPU 23%、GPU 46%、ネットワーク、メモリ 61%、ディスク、電源 22W のタイルが囲み、その下に CPU の詳細とプロセス一覧があります。" width="760" height="1520" loading="lazy" decoding="async" />
    <img src="/assets/images/posts/aistats-to-cydeck/panel-implants-en.webp" alt="英語 UI のメインパネル、Implants タブ。中央の I/O MATRIX 6 LINKED 表示を、TB5 DOCK、OPTICS、AUDIO、STORAGE、LINK、UPLINK の6つの枠が囲み、その下に選択中の TB5 DOCK の詳細とプロセス一覧があります。" width="760" height="1520" loading="lazy" decoding="async" />
  </div>
  <figcaption>パネル幅380ptで描いた検証用レンダリングです。左が Internal タブ、右が Implants タブです。数値とデバイス名はテスト用の固定データで、プロセス一覧の先頭にある長い名前のプロセスはテスト用の合成プロセスです。</figcaption>
</figure>

## v0.9.0 の HUD は CPU を19.8%使い、原因は毎フレームのグリフ整形でした

計測マシンは Apple M4 Pro（12コア：8P + 4E）、macOS 27.2.1 です。この記事の数値はすべてこの1台で取ったものです。

`v0.9.0`（Swiftal `0.4.1`）では、X-Ray HUD を表示すると CPU を18〜20%使っていました。HUD を表示した状態で `top` を10秒間見ると平均19.8%、中央値18.5%で、1時間の累積平均は6.73%でした。同じ時間、AI エージェントの `mcp` サーバープロセス11個はアイドル状態で CPU 0.0%でした。エージェントが使うサーバーより、その様子を表示する HUD のほうが CPU を多く使っていたわけです。この結果を見て、描画の仕組みを作り直すことにしました。

プロファイラが示した原因は2つです。1つ目は、HUD が60Hzごとにシーン全体を無効化して描き直していたこと。2つ目は、フレームごとに CoreText でグリフを整形し直していたことです。レンダリングのサンプル411件のうち、302件が `GlyphAtlas.prepare`、172件が `CTLineCreateWithAttributedString` でした。

## Swiftal 0.5.0 の GPURotor とグリフキャッシュで HUD の CPU 使用率が68.2%下がりました

Swiftal `0.5.0` では2段階の変更を入れました。段階1は `GPURotor` です。ファンの羽根のように回転するだけの要素を、レイアウトを通さずに GPU 側で回します。段階2では CoreText の結果と `GlyphAtlas` をキャッシュし、変わっていない文字を再整形しないようにしました。

比較には Release ビルド3種類を使い、交互に5回ずつ実行しました。各回とも3秒のウォームアップ後、10秒間 `proc_pid_rusage` で値を読んでいます。`before_60` は変更前の60Hz、`after_gpu_60` は変更後の同じ60Hzです。`after_gpu_30` はデフォルトの適応型ペーシングで、ファンだけが回るアイドル時は30Hz、過負荷のスパーク演出が出るときは60Hzで描きます。

| 指標 | `before_60` | `after_gpu_60` | 変化 | `after_gpu_30` | 変化 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 全体 CPU | 15.41% | 7.41% | -51.9% | 4.90% | -68.2% |
| ユーザー CPU | 9.00% | 2.81% | -68.8% | 1.75% | -80.6% |
| 命令数 (M inst/s) | 311.6 | 88.9 | -71.5% (3.5×) | 59.2 | -81.0% (5.3×) |
| ウェイクアップ (/s) | 146.9 | 90.8 | -38.2% | 45.8 | -68.8% |

同じ60Hzでも全体 CPU は51.9%減り、デフォルトの適応型ペーシングでは68.2%減りました。なお、この表の `before_60` の15.41%は、先ほどの `top` の平均19.8%とは計測ツールも区間も違うため、直接は比べていません。

ウィンドウを出さずにフレームのコストだけを測る `--bench-overlay` も、交互に5回実行しました。シーン全体を作り直す経路は、1フレームあたり0.123 msから0.018 msになり、6.8倍速くなりました。レイアウトなしの `GPURotor` 経路は1フレームあたり0.0054 msで、変更前より22.8倍速く、時間にして95.6%の削減です。この経路ではレイアウトパスも再構築も0回で、`gpu-only` の割合は100%でした。

変更後に `sample` で5秒間採取したところ、最初に見つけた5つのホットスポット `GlyphAtlas`、`CTLineCreate`、`makeCTFont`、`tickMotion`、`SwiftalEngine.drain` のサンプルはすべて0件になりました。

## Swiftal 0.6.0 でメインパネルも純 Metal にし、閉じたら0 bytesまで解放します

Swiftal `0.6.0` では、HUD だけでなくメインパネル全体も純 Metal で描くようにしました。HUD とパネルは1つの `SwiftalMetalContext` を共有します。ウィンドウを隠すと、このコンテキストが再生成できるリソースをすべて解放します。

`--bench-panel` でメインパネルを60フレーム描いた結果です。

| シーン | main | layout | encode | GPU | レイアウトパス |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ambient | 0.0260 ms | 0.0000 ms | 0.0313 ms | 1.3145 ms | 0 |
| CRT burst | 0.0240 ms | 0.0000 ms | 0.0343 ms | 0.5650 ms | 0 |

どちらのシーンもレイアウト時間は0.0000 msで、レイアウトパスは0回です。

パネルを100回開閉する回帰テストも追加しました。毎回閉じた直後に、共有 Metal コンテキストの再生成可能なリソースが0 bytesに戻っています。確認した値は `atlasBytes: 0`、`intermediateTextureBytes: 0`、`geometryBufferBytes: 0`、`glyphBufferBytes: 0`、`streamBufferBytes: 0`、`activeRendererCount: 0` です。テスト中に追跡した再生成可能リソースのピークは1,603,952 bytesでした。

CPU 使用率が100%の状態でも、アニメーションは止まりません。`HighLoadPolicy` が間引くのは重いプロセステーブルのスキャンだけで、間隔を2秒、4秒、6秒と延ばします。GPU アニメーションは、`MetalFrameDriver` が `.userInteractive` 優先度のディスプレイリンク専用スレッドで駆動します。`MainActor` を150msブロックしたテストでは、メインスレッドのコールバックは0回のまま、9フレームが最後まで描かれました。

## メニューバーのみの状態で、Cydeck は Stats v3.1.4 より CPU 使用率が83%低くなりました

比較対象は、同じカテゴリのオープンソースアプリ [Stats](https://github.com/exelban/stats) `v3.1.4` です。計測マシンは先ほどと同じ Apple M4 Pro（12コア）、macOS 27.2.1 です。一方のアプリを計測するときは、もう一方を完全に終了させました。ウォームアップの後、`top`、`ps`、`footprint` で1秒間隔のサンプルを15件集めています。

この計測は、改名直前のバージョン `v0.10.0` で行いました。エンジンは現在と同じ Swiftal `0.6.0` です。

| 指標 (単独起動で15秒計測) | **Cydeck (メニューバーのみ、HUD オフ)** | **Stats v3.1.4 (メニューバーのみ)** | **Cydeck (X-Ray Metal HUD 30 FPS オン)** |
| --- | ---: | ---: | ---: |
| **CPU 平均** *(1 core = 100%)* | **0.73%** | 4.21% | 5.05% |
| **CPU 中央値** | **0.70%** | 3.80% | 5.00% |
| **CPU 範囲 (最小–最大)** | **0.0% – 2.0%** | 2.3% – 7.3% | 3.5% – 6.7% |
| **Physical Footprint (`footprint`)** | **46 MB** | 74 MB | 160 MB *(Graphics ~102 MB)* |
| **Malloc ヒープ (Large + Small)** | **40 MB** *(29 + 11 MB)* | 60 MB *(29 + 31 MB)* | 46 MB *(29 + 17 MB)* |
| **RSS (`ps`)** | **105 MB** | 141 MB | 122 MB |
| **コンテキストスイッチ (CSW/s)** | **47.8 /s** | 286.5 /s | 900.9 /s |
| **スレッド** | **7 – 8** | 9 – 11 | 9 |

メニューバーのみの状態を1:1で比べると、CPU 平均は Cydeck が0.73%、Stats が4.21%です。Cydeck の CPU 使用量は5.74分の1（表の丸め前の15サンプル平均基準）で、差は83%です。Physical Footprint は46 MBと74 MBで、28 MB、38%小さくなりました。コンテキストスイッチは毎秒47.8回と286.5回で、6.0分の1です。

X-Ray HUD を30 FPSで表示し続けると、Cydeck は GPU のファンの羽根と Liquid Glass を描き続け、1秒間隔でハードウェアセンサーを更新します。この状態の CPU 平均は5.05%で、メニューバーのみの Stats より0.84パーセントポイント高い値です。Malloc ヒープは46 MBで、Stats の60 MBより小さいままです。Physical Footprint は160 MBまで増え、そのうち約102 MBが Graphics です。この領域は Metal と CoreAnimation のグラフィックサーフェスで、HUD とパネルを閉じると解放されます。閉じた後に共有 Metal コンテキストが0 bytesに戻ることは、先ほどの100回開閉テストで確認しています。

両アプリとも `Malloc Large` に29 MBの領域があります。この領域はアプリのコードではなく、macOS 側が共通で確保している領域だと見ています。

## 計測の限界

- パネルやポップオーバーを開いた状態のピーク使用量は、Cydeck と Stats のどちらも計測していません。
- 改名後の `v1.0.0` では Stats との比較を再実行していません。`v1.0.0` の外部デバイス検出はメインパネルが表示されている間だけ4秒間隔で動き、パネルを隠すか閉じると止まります。そのため、メニューバーのみの経路と HUD のみの経路の挙動は `v0.10.0` と同じです。
- Stats は最初、`v3.1.0` で内蔵の `hdiutil` による自己アップデート（`v3.1.0 → v3.1.4`）中に固まりました。そのため、アップデートが終わって安定した `v3.1.4` を12秒ウォームアップしてから計測しました。
- 計測マシンは Apple M4 Pro（12コア）、macOS 27.2.1 の1台だけです。Intel Mac とほかの Apple Silicon チップでは計測していません。

## v1.0.0 は Homebrew のコマンド1行でインストールできます

[`v1.0.0`](https://github.com/oozoofrog/cydeck/releases/tag/v1.0.0) は `arm64 + x86_64` の Universal ビルドです。DMG は Apple Developer ID で署名し、公証を2回通したうえでステープルしています。

```sh
brew install --cask oozoofrog/tap/cydeck && open -a Cydeck
cydeck install claude-code   # or codex, antigravity, claude-desktop, cursor, all
cydeck devices
```

`cydeck install` は、指定したエージェントにローカル MCP サーバーを登録します。`cydeck devices` はインプラントタブと同じ外部デバイス一覧をターミナルに出力し、`--json` を付けると JSON で出力します。

- ソースコード：[github.com/oozoofrog/cydeck](https://github.com/oozoofrog/cydeck)
- 紹介ページ：[oozoofrog.dev/cydeck](https://oozoofrog.dev/cydeck/)
- レンダリングエンジン：[Swiftal](https://github.com/oozoofrog/Swiftal) `v0.6.0`、レイアウトをバックグラウンドで計算する純 Swift の Metal UI DSL
