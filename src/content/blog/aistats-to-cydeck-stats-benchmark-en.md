---
title: "From AIStats to Cydeck: Cutting HUD CPU with Pure Metal, Then Measuring Against Stats v3.1.4"
summary: "Why the Mac hardware monitor AIStats became Cydeck, and what the external device bay in v1.0.0 does. Moving rendering to pure Metal in Swiftal 0.5.0 and 0.6.0 cut HUD CPU by 68.2%. Measured head to head with Stats v3.1.4, each app running alone for 15 seconds, menu-bar-only Cydeck averaged 0.73% CPU against 4.21% for Stats. What was not measured is listed separately."
cover:
  src: /assets/images/posts/aistats-to-cydeck/cydeck-app-icon.webp
  alt: The Cydeck app icon
date: 2026-12-15 11:59:00 +0900
public: true
categories: [macOS, Metal, AI]
tags: [Cydeck, AIStats, Swiftal, Metal, MCP, Benchmark, Stats, English]
---

*Read in: [한국어](/blog/aistats-to-cydeck-stats-benchmark/) · [**English**](/blog/aistats-to-cydeck-stats-benchmark-en/) · [日本語](/blog/aistats-to-cydeck-stats-benchmark-ja/)*

AIStats is a macOS menu bar app that shows hardware state and serves the same data to AI coding agents through a local MCP server. In `v0.9.0`, leaving the X-Ray HUD on cost 18–20% CPU, so I moved its rendering to pure Metal across Swiftal `0.5.0` and `0.6.0`. Measured against Stats `v3.1.4`, with only one app running at a time for 15 seconds, menu-bar-only Cydeck averaged 0.73% CPU to Stats' 4.21%, 83% lower. Along the way the app was renamed Cydeck; the latest release is [`v1.0.0`](https://github.com/oozoofrog/cydeck/releases/tag/v1.0.0), and the landing page is at [oozoofrog.dev/cydeck](https://oozoofrog.dev/cydeck/).

## AIStats became Cydeck, and v1.0.0 ships 6 external device slots

The rename was about confusion. The name `AIStats` invited people to read it as a fork of [`exelban/stats`](https://github.com/exelban/stats) or as one more AI dashboard. The app is neither. It is a hardware monitor with an X-Ray HUD and a bezelless CRT panel, both drawn in pure Metal. **Cydeck**, short for cyberdeck, fits that. The repository moved from `oozoofrog/aistats` to [`oozoofrog/cydeck`](https://github.com/oozoofrog/cydeck). It is MIT licensed, processes everything locally, and sends no telemetry.

`v1.0.0` adds the Ripperdoc Implants Bay to the main panel. The Implants tab in the main panel sorts external devices into 6 slots: `TB5 DOCK`, `OPTICS`, `AUDIO`, `STORAGE`, `LINK`, and `UPLINK`. Detection uses only IOKit, CoreGraphics, CoreAudio, and FileManager, so it never triggers a macOS privacy (TCC) permission prompt. The same list is available in a terminal through `cydeck devices`. AI coding agents get it through the local MCP tool `get_external_devices`. That MCP server also exposes tools such as `get_system_stats` and `get_top_processes`, and it caps every response at `4 KiB` to keep agent token use down.

The UI ships in English and Korean. There are 306 localized keys, and both languages keep the same layout across panel widths from 320pt to 440pt.

<figure class="screen-figure">
  <img src="/assets/images/posts/aistats-to-cydeck/concept-b-flow-mockup.webp" alt="Design mockup from the internal draft Concept B, showing the 4-stage transition from the HUD to the main panel. From left to right, 4 stages grow while sharing the same CPU, GPU, and MEM tiles: a thin Minimal Strip, an X-Ray HUD with a fan drawing, the main panel on the Internal tab, and the Ripperdoc Bay on the Implants tab. The panel footers read Cydeck v0.11.2." width="1520" height="920" loading="lazy" decoding="async" />
  <figcaption>Design mockup (internal draft Concept B) made while designing the 4-stage shared-element transition from the HUD to the main panel. Its footer shows <code>v0.11.2</code>. It is not a capture of <code>v1.0.0</code> running.</figcaption>
</figure>

<figure class="screen-figure">
  <div class="screen-figure__pair">
    <img src="/assets/images/posts/aistats-to-cydeck/panel-normal-en.webp" alt="The main panel's Internal tab in the English UI. A Mac mini cutaway sits in the center, surrounded by tiles for CPU 23%, GPU 46%, network, memory 61%, disk, and power 22W. CPU details and a process list sit below." width="760" height="1520" loading="lazy" decoding="async" />
    <img src="/assets/images/posts/aistats-to-cydeck/panel-implants-en.webp" alt="The main panel's Implants tab in the English UI. An I/O MATRIX 6 LINKED badge in the center is surrounded by 6 slots: TB5 DOCK, OPTICS, AUDIO, STORAGE, LINK, and UPLINK. Details for the selected TB5 DOCK and a process list sit below." width="760" height="1520" loading="lazy" decoding="async" />
  </div>
  <figcaption>Verification renders at a 380pt panel width: the Internal tab on the left, the Implants tab on the right. Values and device names come from a test fixture, and the long-named process at the top of the list is a synthetic test process.</figcaption>
</figure>

## The v0.9.0 HUD used 19.8% CPU, mostly reshaping glyphs every frame

All numbers in this post come from one machine: an Apple M4 Pro (12 cores: 8P + 4E) on macOS 27.2.1.

In `v0.9.0` (Swiftal `0.4.1`), the X-Ray HUD used 18–20% CPU while visible. A 10-second `top` run with the HUD active averaged 19.8%, with a median of 18.5%. The 1-hour cumulative average was 6.73%. Over the same period, 11 idle `mcp` server processes belonging to AI agents sat at 0.0% CPU. The HUD showing those servers cost more CPU than the servers themselves. That result is why I reworked the rendering.

The profiler pointed at 2 causes. The HUD invalidated and redrew the whole scene at 60Hz. It also reshaped every glyph with CoreText on every frame. Of 411 render samples, 302 landed in `GlyphAtlas.prepare` and 172 in `CTLineCreateWithAttributedString`.

## GPURotor and glyph caching in Swiftal 0.5.0 cut HUD CPU by 68.2%

Swiftal `0.5.0` shipped 2 stages. Stage 1 is `GPURotor`: elements that only rotate, such as fan blades, spin on the GPU with no layout pass. Stage 2 caches CoreText results and the `GlyphAtlas`, so unchanged text is never shaped twice.

The comparison ran 3 Release builds, interleaved, 5 runs each. Every run had a 3-second warmup followed by 10 seconds of `proc_pid_rusage` readings. `before_60` is the old code at 60Hz. `after_gpu_60` is the new code at the same 60Hz. `after_gpu_30` is the default adaptive pacing: 30Hz while only the fan spins, 60Hz while fault sparks play.

| Metric | `before_60` | `after_gpu_60` | Change | `after_gpu_30` | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Total CPU | 15.41% | 7.41% | -51.9% | 4.90% | -68.2% |
| User CPU | 9.00% | 2.81% | -68.8% | 1.75% | -80.6% |
| Instructions (M inst/s) | 311.6 | 88.9 | -71.5% (3.5×) | 59.2 | -81.0% (5.3×) |
| Wakeups (/s) | 146.9 | 90.8 | -38.2% | 45.8 | -68.8% |

At the same 60Hz, total CPU fell 51.9%. With default adaptive pacing it fell 68.2%. The 15.41% `before_60` figure comes from a different tool and window than the 19.8% `top` average above, so the two are not directly comparable.

The offscreen `--bench-overlay`, which times frames without a window, also ran 5 interleaved times. The full-rebuild path went from 0.123 to 0.018 ms per frame, 6.8 times faster. The zero-layout `GPURotor` path took 0.0054 ms per frame: 22.8 times faster than before, 95.6% less time. It ran with 0 layout passes and 0 rebuilds, and `gpu-only` was 100%.

A 5-second `sample` after the change found 0 samples in each of the 5 original hotspots: `GlyphAtlas`, `CTLineCreate`, `makeCTFont`, `tickMotion`, and `SwiftalEngine.drain`.

## Swiftal 0.6.0 moved the main panel to pure Metal and purges it to 0 bytes on close

Swiftal `0.6.0` draws the entire main panel in pure Metal, not only the HUD. The HUD and the panel share one `SwiftalMetalContext`. When the windows hide, that context releases every resource it can recreate.

`--bench-panel` drew 60 main-panel frames:

| Scene | main | layout | encode | GPU | Layout passes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ambient | 0.0260 ms | 0.0000 ms | 0.0313 ms | 1.3145 ms | 0 |
| CRT burst | 0.0240 ms | 0.0000 ms | 0.0343 ms | 0.5650 ms | 0 |

Both scenes spent 0.0000 ms in layout and ran 0 layout passes.

A regression test opens and closes the panel 100 times. After every close, the shared Metal context's recreatable resources returned to 0 bytes: `atlasBytes: 0`, `intermediateTextureBytes: 0`, `geometryBufferBytes: 0`, `glyphBufferBytes: 0`, `streamBufferBytes: 0`, and `activeRendererCount: 0`. The peak tracked recreatable total during the test was 1,603,952 bytes.

Animations also keep running at 100% CPU. `HighLoadPolicy` slows only the heavy process-table scans, backing off to 2, 4, and 6 seconds. GPU animation runs on a dedicated `.userInteractive` display-link thread driven by `MetalFrameDriver`. In a test that stalled `MainActor` for 150ms, the main thread received 0 callbacks while 9 frames completed.

## Menu bar only, Cydeck used 83% less CPU than Stats v3.1.4

The comparison target is [Stats](https://github.com/exelban/stats) `v3.1.4`, an open-source app in the same category. The machine is the same Apple M4 Pro (12 cores) on macOS 27.2.1. While measuring one app, the other was fully quit. After warmup, `top`, `ps`, and `footprint` collected 15 samples at 1-second intervals.

This run used `v0.10.0`, the last build before the rename. It runs the same Swiftal `0.6.0` engine as today.

| Metric (15s standalone run) | **Cydeck (menu bar only, HUD off)** | **Stats v3.1.4 (menu bar only)** | **Cydeck (X-Ray Metal HUD on, 30 FPS)** |
| --- | ---: | ---: | ---: |
| **CPU avg** *(1 core = 100%)* | **0.73%** | 4.21% | 5.05% |
| **CPU median** | **0.70%** | 3.80% | 5.00% |
| **CPU range (min–max)** | **0.0% – 2.0%** | 2.3% – 7.3% | 3.5% – 6.7% |
| **Physical Footprint (`footprint`)** | **46 MB** | 74 MB | 160 MB *(Graphics ~102 MB)* |
| **Malloc heap (Large + Small)** | **40 MB** *(29 + 11 MB)* | 60 MB *(29 + 31 MB)* | 46 MB *(29 + 17 MB)* |
| **RSS (`ps`)** | **105 MB** | 141 MB | 122 MB |
| **Context switches (CSW/s)** | **47.8 /s** | 286.5 /s | 900.9 /s |
| **Threads** | **7 – 8** | 9 – 11 | 9 |

In the 1:1 menu-bar-only comparison, Cydeck averaged 0.73% CPU and Stats 4.21%. That is 5.74 times less CPU (computed from unrounded 15-sample averages), an 83% difference. Physical Footprint was 46 MB against 74 MB, 28 MB or 38% smaller. Context switches were 47.8 per second against 286.5, 6.0 times fewer.

With the X-Ray HUD on at 30 FPS, Cydeck keeps animating the GPU fan blades and Liquid Glass and refreshes hardware sensors every 1 second. In that state it averaged 5.05% CPU, 0.84 percentage points above menu-bar-only Stats. Its Malloc heap stayed at 46 MB, still below Stats' 60 MB. Physical Footprint grew to 160 MB, of which about 102 MB is Graphics. That region holds Metal and CoreAnimation graphics surfaces, and it is released when the HUD and the panel close. The return to 0 bytes in the shared Metal context after closing comes from the 100-cycle open/close test above.

Both apps show a 29 MB `Malloc Large` region. It appears to be a macOS system-wide allocation, not app code.

## Limits

- Peak usage with the panel or popover open was not measured for either app.
- The Stats comparison was not rerun on the renamed `v1.0.0`. In `v1.0.0`, the external device probe runs every 4 seconds only while the main panel is visible, and it stops when the panel hides or closes. The menu-bar-only and HUD-only paths therefore behave the same as in `v0.10.0`.
- Stats first hung on `v3.1.0` during its built-in `hdiutil` self-update (`v3.1.0 → v3.1.4`). The fair run used the settled `v3.1.4` after a 12-second warmup.
- Everything ran on one machine, an Apple M4 Pro (12 cores) on macOS 27.2.1. Intel Macs and other Apple Silicon chips were not measured.

## Installing v1.0.0 takes one Homebrew command

[`v1.0.0`](https://github.com/oozoofrog/cydeck/releases/tag/v1.0.0) is a Universal `arm64 + x86_64` build. The DMG is signed with an Apple Developer ID, notarized twice, and stapled.

```sh
brew install --cask oozoofrog/tap/cydeck && open -a Cydeck
cydeck install claude-code   # or codex, antigravity, claude-desktop, cursor, all
cydeck devices
```

`cydeck install` registers the local MCP server with the agent you name. `cydeck devices` prints the same external device list as the Implants tab, and `--json` switches the output to JSON.

- Source: [github.com/oozoofrog/cydeck](https://github.com/oozoofrog/cydeck)
- Landing page: [oozoofrog.dev/cydeck](https://oozoofrog.dev/cydeck/)
- Rendering engine: [Swiftal](https://github.com/oozoofrog/Swiftal) `v0.6.0`, a pure-Swift Metal UI DSL that computes layout in the background
