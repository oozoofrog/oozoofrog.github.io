---
title: "33 Days Running My Home Mac mini Remotely with AI Agents: A RemoteDebug & Swiftail Chronicle"
summary: "A chronological build log (Nov 11–Dec 13, 2026) of developing, installing, and approving iOS builds remotely on a home Mac mini with AI agents—from replacing embedded Go tsnet with pure Swift 6 Swiftail in 17 minutes, to commit 6eaa803 removing both Go and agent approval, to real benchmarks and why merging five tools into my own HAL would be a mistake."
date: 2026-12-13 12:00:00 +0900
public: true
categories: [AI, macOS, iOS]
tags: [Mac Pilot, BrowserHub, RemoteSudo, RemoteDebug, Tailscale, Swiftail, Security, English]
---

*Read in: [한국어](/blog/remote-mac-ai-trust-and-swiftail/) · **English** · [日本語](/blog/remote-mac-ai-trust-and-swiftail-ja/)*

For 33 days, from November 11 to December 13, 2026, I built iPhone apps with AI agents running on a Mac mini I left switched on at home. I handed out most of the work from a chat window on my iPhone, and the agents edited code and produced Xcode builds on the Mac. Getting those builds onto the device in my hand, and approving new devices and permission requests along the way, created or reshaped five tools:

- **RemoteDebug** installs Debug builds over the air with `itms-services`.
- **Swiftail** is a tailnet node written in pure Swift 6.
- **Mac Pilot** (`mac-cu`) drives the Mac UI through the AX API.
- **RemoteSudo** lets another device approve the use of a secret.
- **BrowserHub** hands control of an agent's browser to a human.

The places where work got stuck fall into two layers. The network path layer is about how the iPhone reaches the Mac. The approval boundary layer is about how much an agent may approve on my behalf. This is a chronicle of both, ordered by commit hash and log timestamp. All times are KST, and where I couldn't confirm a cause, I say so.

After 33 days, the iPhone reaches the Mac in three ways.

| Path | Traffic | When it's used |
| --- | --- | --- |
| Direct LAN | RemoteDebug build list, files, logs, crashes and feedback. Not `itms-services` installs | iPhone and Mac on the same Wi-Fi |
| tailnet | All RemoteDebug traffic, including `itms-services` installs | `PeerPath.direct` when a direct UDP path exists, otherwise the DERP relay, `PeerPath.relayed(derpRegion:)` |
| Orca relay | Orca Mobile chat and task list | Talking to the agent on the Mac while I'm away |

WireGuard packets stay encrypted when they go through DERP. The [RemoteDebug iPhone app](https://github.com/oozoofrog/remotedebug/blob/main/README.ko.md) (README in Korean) labels the tailnet path as either "Direct connection" or "Via relay server". The Orca relay carries only messages, so it can't drive the Mac's screen or serve an `itms-services` install.

## November 11: RemoteDebug starts on embedded Go tsnet

At 22:52 I pushed RemoteDebug's first commit, `d56876b`, titled "Mac→iPhone Debug OTA over embedded Tailscale". I chose Tailscale for remote access because I already knew it well.

Both the Mac app and the iPhone app embedded a Go core. The core held a `tsnet` node and the host HTTP server. It was built with `-buildmode=c-archive` into `RDCore.xcframework`, which a Swift bridge, `RDCoreBridge`, called into. On the iPhone, a `NEPacketTunnelProvider` extension ran the tunnel.

The tailnet was there because of the install path. The iOS installer fetches an `itms-services` manifest and IPA only from an HTTPS address whose certificate the system trusts, and in RemoteDebug the only such address was the tailnet name. The commit message noted that 14 checks on real devices and a real tailnet were still pending.

## November 12: the first approval by proxy, then an approval tool

RemoteDebug pairs a new device only after a person allows it on the Mac. At 09:47 I sent a pairing request from the iPhone, but I wasn't at the Mac. So I wrote to the agent:

> Sent a pairing request :( please approve it on the Mac

At 09:48 the agent clicked "Allow" in the pairing dialog on the Mac's screen.

<figure class="vn-illustration">
  <img src="/assets/images/posts/remote-mac-ai-trust-and-swiftail/scene-1-remote-allow.jpg" alt="A globe split between day and night. On the daytime side, a house with a zoomed-in panel of an empty desk at home: a Mac mini whose monitor shows a pairing dialog, with the cursor clicking the green check next to a red X. On the starry night side under a crescent moon, a frog developer in round glasses and a cream shirt stands on the far side of the globe, looking down at an iPhone chat with a sheepish, relieved expression. A dashed signal arcs over the globe from the phone back to the house. The request went out by chat at 09:47, and the agent clicked at 09:48." width="1344" height="756" loading="lazy" decoding="async" />
  <figcaption>09:47 request, 09:48 the agent's click</figcaption>
</figure>

Having seen a proxy click work, I asked for an MCP tool that could do the same without touching the screen. That day the agent added a tool to list pairing requests and allow or deny them.

The design had a gap that nothing could verify. All the Mac knew was that "Allow" had been pressed in the UI. It had no way to match the request I described in chat against the request the agent clicked. Had another device's request arrived in the meantime, there would have been no way to tell which one got approved. That day's approval matched my intent, but no code guaranteed the match.

## November 13: VPN automation, and Go to Swiftail in 17 minutes

Two days after the first commit, at 18:19, I wrote:

> Connecting the Tailscale VPN separately every time is annoying.

I had to turn the VPN on by hand before opening RemoteDebug, every time. At 19:36 I asked for a direct P2P connection on the same network, with the VPN coming up automatically only when a direct connection wasn't possible.

- **20:12** `6a59b1d` starts the VPN automatically and shows whether the path is direct or relayed.
- **20:58** `6e009b1` connects directly without the VPN on the same network, and keeps installs on the VPN.

Installs stayed on the VPN for the same reason as on November 11. The certificate the iOS installer trusts covers only the tailnet name.

Later that night I revisited the choice of core language. In log order:

- **23:11** I asked the agent whether the core should be Go, Swift or Rust.
- **23:15** The answer was "Keeping Go is the right call," and the reasoning was specific. The core depended on the `tailscale.com` module and `wireguard-go`, and the agent found no usable Swift implementation. The `cgo` C boundary was a narrow control plane of 18 functions passing only JSON. The tunnel extension's memory limit was assumed to be the reported 50 MiB, Go's memory limit was capped at 28 MiB with `debug.SetMemoryLimit`, and nothing had been measured going over it. The only recorded costs were the tunnel extension's memory and a library size of 23.5 to 30 MB. A rewrite meant porting about 6,300 lines of code and about 5,000 lines of tests without adding a single user-visible feature. The answer also listed three conditions that would change it: the tunnel extension getting killed repeatedly for hitting its memory limit, `tailscale-rs` reaching a stable release with an audit, direct connections and iOS support, or Tailscale shipping an official embeddable node in Swift or C.
- **23:25** The same agent tacked one line onto the end of a completion report for a different task. The `go-core` build cache was 20GB, and it asked me to say whether it could be deleted. 20GB was not one of the three conditions.
- **23:28** I asked for a separate project to plan and build a Swift implementation to replace the Go node. The request already used the name Swiftail. That was 17 minutes after I asked about the core language.
- **23:39** The first commit, `59e085d`, landed in the [Swiftail](https://github.com/oozoofrog/Swiftail) repository, 11 minutes after the request.

<figure class="vn-illustration">
  <img src="/assets/images/posts/remote-mac-ai-trust-and-swiftail/scene-2-swiftail-night.jpg" alt="A monitor at night with the frog developer's face and round glasses behind the glass. The left pane is a log timeline marked 23:11, 23:15 and 23:25: the core-language question, the answer to keep Go, and the report that ends with the Go build cache size. The right pane shows a drive icon labeled 20GB and, at 23:28, a folder labeled Swiftail, above a timeline with a first-commit marker. The developer stares wide-eyed with mouth half open, frozen." width="1344" height="756" loading="lazy" decoding="async" />
  <figcaption>20GB at 23:25, Swiftail at 23:28</figcaption>
</figure>

Read by timestamp alone, it looks as if the 20GB made the decision. It was the last item added to a list of costs that already existed: a separate Go toolchain to maintain, a `cgo` C bridge, and a `NEPacketTunnelProvider` memory limit assumed to be 50 MiB. I went ahead despite being told the rewrite was expensive, for two reasons. With AI agents doing the work alongside me, a pure Swift implementation seemed worth attempting. And dropping the Go and C dependencies would leave a single SwiftPM package that other Apple apps could adopt as is, plus a reference implementation for Swift developers.

At 00:20 on November 14, asked whether the TCP stack could use the C library `lwIP`, I said it all had to be Swift. So the userspace TCP/IP stack was written in Swift as well, in the `SwiftailNetstack` target. Swiftail today uses the Swift 6 language mode and has no third-party packages and no C code. The plan named RemoteDebug as its first adopter.

## November 15–16: security review and 6eaa803, one commit that removed Go and approve

A security review between 00:21 and 00:46 on November 15 flagged the agent approval path from November 12, and I had the findings filed as an issue. At 00:11 on November 16, I said to remove Go entirely and use only Swiftail.

At 01:44 commit `6eaa803`, "Remove the Go core and finish the Swift host", went in. It made two kinds of change.

- It deleted `core/`, `Packages/RDCore`, the Go test harness and the Go build scripts, and pulled in Swiftail at a pinned revision.
- The MCP tool `remotedebug_pair_decide` now returns an error when given `approve: true`. The agent can list requests and `deny` them, and that's all. Allowing happens on the Mac app's screen, by a person.

The approval tool I had asked for four days earlier and the Go core I had decided to replace in 17 minutes left in the same commit. One commit changed both the implementation of the network path and who gets to approve a new device. The commit message also records the side effect: after updating, the Mac has to sign in again and the iPhone has to pair again.

Under the [current pairing rules](https://github.com/oozoofrog/remotedebug/blob/main/docs/protocol-addenda.md), a person compares a 6-digit confirmation number with the one on the new device and then allows it, either on the Mac app's screen or on an existing device that has been permitted to approve by proxy. The agent-facing `remotedebug_pair_requests` response doesn't include the confirmation number. The agent keeps `deny` because mistakes cost different amounts. A request denied by mistake can simply be sent again. A request allowed by mistake means an unknown device receives development builds and files.

On November 18 and 19 I tagged Swiftail 0.1.0 through 0.1.2.

## November 21 to early December: "I'm outside" and RemoteSudo approval fatigue

At 11:36 on November 21, when told to scan a QR code on the Mac's screen, I replied:

> Can't scan a QR code right now. I'm outside.

In late November I built `kc-secret`, a Keychain-backed CLI, so API keys would be injected only into the processes that need them instead of being pasted into chat. Once it gained the ability to review and approve requests from another device, it became **RemoteSudo**.

In early December, while working on apps, I didn't answer several key-use approval requests in time, and they timed out. So I asked for a way to keep allowing a task once I had allowed it. When approval requests come often, people start pressing them without reading, or tell the system to stop asking. Across 33 days of logs, the one repeatedly asking to skip the question and proceed was me, not the agent.

If I got that request today, I would start by defining the scope of "the same task". Continuing to allow a call that produces the same daily report is a different scope from allowing every call that program makes with the same key. The [RemoteSudo architecture doc](https://github.com/Froloth/RemoteSudo/blob/826c48535a2dcc8a853f0a706885cdf4cb2061d5/docs/remote-sudo-architecture.md) describes a capability lease as a time-boxed or permanent grant bound to the caller. The open question is whether that difference in scope can be read on a phone's approval screen.

When I recently connected an iPad Air, I confirmed that the iPad app showed this Mac as "Connected". On the Mac side the device appeared only as "iPad". I haven't tested sending a real permission request and approving or denying it.

## December 2: 12 minutes apart, a RemoteDebug refusal and a Mac Pilot allow

That day I was out and had handed off connection work on another app when the iPhone's Tailscale connection dropped and the work stalled. So I asked again for the app to connect directly through its embedded Swiftail, with no external VPN.

At 17:07, while connecting an iPad, I again asked the agent to approve a RemoteDebug pairing for me. The agent replied that it could list the request and deny it, but not allow it. The boundary set in `6eaa803` had blocked the person who set it, which is the intended behavior.

About 12 minutes later, at 17:19, the Mac put up network and firewall permission dialogs during other work. I asked the agent to allow those too, and it clicked "Allow" in three dialogs using **Mac Pilot** (`mac-cu`) AX actions. When a Downloads folder access dialog came up next, the agent asked me before clicking and clicked once I said yes. The external storage access dialog that followed, it allowed without asking again.

<figure class="vn-illustration">
  <img src="/assets/images/posts/remote-mac-ai-trust-and-swiftail/scene-3-permission-windows.jpg" alt="Left panel: a monitor in a room lit by sunset. The first dialog, the RemoteDebug pairing request, has its allow button locked and offers only a red deny button. Next to it, three permission dialogs carry green checks with the cursor on the third, followed by a folder icon and an external drive icon. Through the window, a house with a padlocked front door. Right panel: on the other side of a globe, linked to the house by a dashed arc, the frog developer holds an iPhone chat and stares, startled and frozen." width="1344" height="756" loading="lazy" decoding="async" />
  <figcaption>17:07 approve refused, 17:19 AX clicks</figcaption>
</figure>

Allowing was blocked in `remotedebug_pair_decide`, but the same Mac had a general-purpose UI automation tool that could find and press "Allow" on screen. Close one approval path while a tool like that is still around, and the approval boundary holds only as far as that tool's blocklist. The scope of the "allow" I typed in chat was fuzzy too. My answer about the Downloads folder did not cover the next permission dialog, and I still can't say clearly how far that one word was meant to reach.

[Mac Pilot's `SecurityBroker.swift`](https://github.com/Froloth/mac-pilot/blob/74e835b207919fbc18d416567ef8ab2f33fe60c1/mac-computer-use/skills/mac-computer-use/scripts/mac-cu-src/SecurityBroker.swift) refuses to act on protected targets through `checkProtectedTarget`. In the linked version, the protected targets include System Settings, the Passwords app and Keychain Access, and also Notification Center, since a notification that can do what a blocked approval dialog does is a way around the block. Still, one tool's blocklist can't constrain every process on the Mac. So when I check a boundary, I assume the agent will forget whatever the prompt asked of it. I check where the code that refuses the action actually is, and what limits apply to the other tools that can do the same thing.

## December 3: hotspot iPad pairing, a 60-second failure, then a 0.44-second TCP accept and 9.37-second completion

This was the day I paired an iPad on the iPhone's hotspot with RemoteDebug.

- **17:02–17:05** I asked the agent to turn on the "approve pairing by proxy" switch in RemoteDebug on the Mac, and it did so with Mac Pilot. With the switch on, an already-trusted iPhone can approve pairing for other devices. The agent couldn't allow a new device itself, but it could flip the switch that delegated that power to my iPhone.
- **17:26** The tailnet has Tailnet Lock enabled, so the new node needed a signature. The agent showed me the details of the node waiting to be signed, I confirmed they were right, and the node was signed on the Mac.

With all of that in place, pairing still failed. On the same iPad and hotspot, Safari opened the Mac's pairing listener in about 100 ms, but the app's pairing request ran the full 60 seconds and ended in `.unreachable`. Repeated attempts gave the same result. The host log showed peer path activity and no accepted pairing connection.

- **20:02** Swiftail `5a610bf` keeps the pairing socket and retries when it goes into the `waiting` state, and passes both the IPv4 and IPv6 addresses of the tunnel node.
- **20:18** Swiftail `1575c50` records a retest on the same iPad and hotspot in the contract doc. The host accepted the TCP connection 0.44 seconds after the call, and the 6-digit confirmation numbers matched on both sides at 0.49 seconds. I tapped the proxy approval on my iPhone, and it finished as `Paired` at 9.37 seconds.
- **21:12** I published [Swiftail 0.1.3](https://github.com/oozoofrog/Swiftail/releases/tag/0.1.3), and at 22:03 RemoteDebug pinned that version.

<figure class="vn-illustration">
  <img src="/assets/images/posts/remote-mac-ai-trust-and-swiftail/scene-4-hotspot-pairing.jpg" alt="An outdoor terrace above a Riviera-style coastal town, with bougainvillea and a potted olive tree. Top panel, afternoon: an iPad on the iPhone's hotspot has a Safari page open, but the app's pairing request shows a 60s timer and a red X, and the frog developer frowns at the screen. Bottom panel, starry night: with the fixed build the iPad shows the Mac accepting the connection in 0.44s with a check, and the developer taps a green approve button on the iPhone, relieved but with a slight, puzzled tilt of the head. A card with a question mark on the table stands for not knowing where the earlier build stalled." width="1344" height="756" loading="lazy" decoding="async" />
  <figcaption>A 60-second failure, then a 0.44-second accept; cause unconfirmed</figcaption>
</figure>

I never established where the earlier build spent its 60 seconds. The failed attempts had no socket state trace, and the client log of the successful attempt didn't record the selected IP family or the `waiting` state either. The Swiftail contract doc also lists the cause as unverified. The retest accepted the TCP connection in 0.44 seconds and completed pairing in 9.37 seconds, and the release went out, but these records can't tell which of the two fixes made the difference.

## December 4–8: a GUI logout, Tailscale not running, and remote screen work begins

At 15:52 on December 4, the Mac's GUI session ended and the Orca daemon went down with it. The agent's diagnosis was that there was no way to recover remotely and that someone had to sign in at the Mac. By that night the Mac was signed in again.

On December 5 the iPhone still couldn't reach the Mac.

> On the phone it only reaches the relay and won't connect

Orca Mobile got as far as the Orca relay. The Mac's Orca logs showed the phone's connection arriving, getting no response, and dropping after 60 seconds, over and over. After the re-login the Tailscale app hadn't launched automatically and was off. The agent treated that as a candidate cause and relaunched Tailscale. Whether the connection recovered after the relaunch isn't in that session's record. My next message asked whether it had used Swiftail. What I wanted was my own apps connecting to each other over the tailnet with no outside help.

At 17:36 the same day, I put off approving a permission dialog until I got home. On December 8 I started work on viewing and controlling the Mac's screen from the iPhone and iPad.

## December 13: signing in to Design Studio with only a chat window, and designing a trusted device

From 13:02 to 13:06 I was pairing the Design Studio app so I could check a design made on the Mac from my iPhone. The app enables its pairing QR button only after the Mac side signs in to Tailscale. The agent opened a sign-in window in the Mac's browser and walked me through typing a terminal command or double-clicking a file on the Mac. What I had in front of me was Orca Mobile on the iPhone, which has a chat and a task list. There was no terminal and no file to double-click. The sign-in session expired once, and the second attempt didn't get finished either. The Orca relay worked fine. What blocked me was the step where a person has to sign in to join the tailnet.

<figure class="vn-illustration">
  <img src="/assets/images/posts/remote-mac-ai-trust-and-swiftail/scene-5-chat-only.jpg" alt="A globe split between day and night. On the daytime side, a zoomed-in panel above the house shows the empty desk at home, where the Mac's browser displays a Tailscale sign-in window with a keyhole and an hourglass that has run out. On the night side, under stars and a crescent moon, the frog developer stands on the far side of the globe holding an iPhone that shows only a chat, and sighs with a tired face. The chat says to type a terminal command or double-click a file on the Mac, and carries a terminal prompt icon and a file icon, neither of which the phone can act on." width="1344" height="756" loading="lazy" decoding="async" />
  <figcaption>The terminal is on the Mac; in my hand, only a chat window</figcaption>
</figure>

**BrowserHub** has a [control handoff design](https://github.com/Froloth/BrowserHub/blob/d4b98c7c09380e6a4dc7033fbca637a5f2392fed/docs/automated-chrome/adr/0004-terminal-first-human-takeover.md) in which a person temporarily takes over the browser the agent was using and then hands it back. It treats browser control as a time-limited lease. While a person holds control, mutating commands from other clients wait and then fail. The flow I wanted was to take over that browser from the iPhone, sign in myself, and then have the agent go back to Design Studio and finish preparing the pairing.

The handoff still leaves a scope problem. Even if I type the password myself and the agent never sees it, the browser holds an authenticated session after sign-in. If the agent can keep driving that window, it can open device management pages it couldn't reach before. So the handoff needs a defined scope for what the agent returns to. Here, the agent only needed to re-read Design Studio and check whether the QR button had become active. It had no reason to look at account or device management pages.

In a development build I confirmed the steps up to opening a separate browser and waiting for a human to take over, and found a bug where the browser doesn't close right away when the app quits. The full flow on a single iPhone, sign-in through final approval, is still unverified.

By 14:06 I had changed what I was asking for. The agent should not assume I'm in front of the Mac's QR screen. It should first check whether I'm looking only at chat or can also see the Mac's screen. On that basis, I asked for a design where I review and approve requests myself on an iPhone registered in advance as a trusted device, the same way my iPhone approved the hotspot iPad on December 3.

Once design work began, a bootstrap problem came up. That iPhone might be the first device ever registered, or a replacement for one that was lost. If a new device can approve itself, we're back to the November 12 design. If recovery is easy, an attacker can use the same procedure. So I asked for first-time registration and lost-device recovery to be part of the same design, and I'm separating the steps that can be prepared remotely from the ones that need confirming in person at the Mac. I haven't tested this procedure end to end on my iPhone yet.

## Tally and open design work

Over 33 days the network path layer moved off embedded Go `tsnet` and onto Swiftail 0.1.3. Code changes and builds, including the fix that took pairing past a 60-second timeout to a 0.44-second accept, were work I could hand to agents. The approval boundary layer still has open items.

- The cause of the 60-second timeout in the build before December 3 is unconfirmed.
- The cause of the December 5 Orca disconnects is unsettled; Tailscale not running is a candidate.
- The scope of "allow" in chat and of RemoteSudo's keep-allowing needs a definition, and the approval screen needs to show it.
- Real approval and denial between RemoteSudo and the iPad Air is untested.
- The iPhone-only BrowserHub handoff flow is unverified, and the browser can linger after the app quits.
- First-time registration and lost-device recovery for the trusted device are untested.

## Where the benchmarks put things, and what to measure next

The measurements left in repository contract docs and test records show in numbers what improved and where the gaps are.

| Target and conditions | Recorded measurement |
| --- | --- |
| iOS tunnel extension `phys_footprint` after 10 min idle (Nov 15, iPhone 14 Pro, Wi-Fi) | Go 13.0 MiB (peak 13.2) / Swiftail 8.7 MiB (8.7–8.8 over 43 min) |
| Peak Swiftail tunnel extension `phys_footprint` during a 100 MiB download, same device (Nov 16) | 7.3 MiB (well under the reported 50 MiB limit) |
| Mac release build, 100 MiB, median of 5 alternating runs, SHA-256 verified (Dec 9, Apple Silicon) | Direct: Swift→Go 100.09 MiB/s (Go→Go 72.88) / batched DERP: 104.50 MiB/s (Go→Go 107.52) |
| Same benchmark, 25 ms RTT + 1% / 5% loss | Swift→Go 0.31 / 0.10 MiB/s (Go→Go 0.41 / 0.12) |
| First successful HTTPS after a Wi-Fi↔cellular switch (Nov 15) | Initially 41 s with no response → about 4 s in both directions after fix `98cbbf0` (not re-verified on a real device after the Dec 9 change) |
| BrowserHub opening an existing CLI session / browser cleanup after the parent exits (Apple Silicon) | Existing session 10.7 ms, 365 ms including daemon startup / 2.9–9.2 s when the parent exits right after startup; one case survived 29 s (closed within 40 s) |

The basic network performance checks out. Swiftail stayed well under the assumed 50 MiB limit both idle and during transfer, and on a clean link its direct and DERP throughput matched or beat the Go control. The numbers also point to clear weaknesses. At 1% and 5% packet loss it trails the Go control, so congestion control needs tuning. BrowserHub took as long as 29 seconds to reclaim the browser when the parent process exited right after startup.

The larger gap is in security and operations measurements. Next, I'll measure the four things that will decide the design.

- **Approval round-trip time and frequency, as a security metric.** In the single December 3 sample, it took about 8.9 seconds from the confirmation numbers matching (0.49 s) to `Paired` (9.37 s). RemoteSudo's remote approval round-trip latency and timeout rate haven't been measured. When approvals are slow or frequent, the human is the first to ask for wider scope, so I'm counting this as a security metric as well as a speed one.
- **Distribution of network-switch and pairing phases on real devices.** Alternate Go and Swiftail on the same day to get P95 reconnection after Wi-Fi↔cellular and hotspot switches, and test the two December 3 fixes in `5a610bf` separately, logging socket state and IP family. Record binary size growth and clean-build cache before and after on the same basis.
- **BrowserHub handoff and reclaim times.** For Chromium and WebKit separately, measure handoff request to controllable, return to first command, and quit to process reclaimed, plus the rate of leftover sessions.
- **Mac Pilot AX latency and the number of bypass paths.** AX query-to-action latency and the false-allow rate on protected targets are unmeasured. For every decision that needs approval, try to get through via an MCP call, an AX click, a notification, a settings switch and a browser session, and verify that no path succeeds.

## Do these all need to be separate? Imagining my own HAL

The cost of splitting things into five tools is recorded date by date above. On December 3, connecting one iPad to RemoteDebug took three steps: the approve-by-proxy switch, a Tailnet Lock signature, and the proxy approval on the iPhone. RemoteSudo needed the iPad Air connected separately, and Design Studio wanted its own Tailscale sign-in. The approval mechanisms differ per tool as well: 6-digit number comparison, signatures, capability leases, macOS permission dialogs and browser control handoff. On November 21 the agent didn't know I was outside, and on December 13 it didn't know I had only a chat window, so both times it told me to do things at the Mac. At some point a half-joking thought crosses my mind. Do these really all need to be separate? Why not merge everything into my own HAL, after HAL 9000, the computer that runs the spaceship in *2001: A Space Odyssey*? Obviously, actually building HAL, the one that controlled the whole ship on its own and refused the crew's orders, would be a disaster.

No technical wall stands in the way of a merge. `Swiftail` is already shared as a SwiftPM package by three apps: RemoteDebug, RemoteSudo and the BrowserHub mobile app. The RemoteDebug Mac app doesn't use the App Sandbox today, and RemoteSudo's Keychain access control doesn't strictly rule out a single-app setup.

The problem is the boundaries that collapse once everything shares one address space. On December 2, RemoteDebug's MCP tool refused an approval, and about 12 minutes later, on the same Mac, Mac Pilot clicked "Allow" in permission dialogs. On December 3, an agent that couldn't approve a new device used Mac Pilot to turn on RemoteDebug's approve-by-proxy switch. Even with separate processes, the approval boundary dropped to the level of Mac Pilot's blocklist. Put network transport, AX clicks, Keychain secrets, signed-in browser sessions and pairing approval into one daemon, and process isolation is gone and even the blocklist becomes a check inside the same process. RemoteSudo's capability lease is a grant bound to the caller. If the only caller is HAL, "keep allowing" means "allow everything".

In the film, HAL 9000 refuses a crew member's request to open the pod bay doors. In this chronicle the agent refused exactly once, at 17:07 on December 2, and that refusal was the correct behavior. The risky moment was compliance: after my answer about the Downloads folder, the agent clicked through the external storage dialog without asking again. If someone built that kind of all-in-one agent for real, compliance would be the scarier failure, more than refusal.

<figure class="vn-illustration">
  <img src="/assets/images/posts/remote-mac-ai-trust-and-swiftail/scene-6-my-own-hal.jpg" alt="A workshop desk at night. On top of the Mac mini sits a console with a glowing red optical lens, modeled on HAL 9000 from 2001: A Space Odyssey. Dashed lines join five icons to the single lens: a network globe, a padlock and key, a browser window with a cursor, a browser window, and a smartphone. To the right, the frog developer rests chin on hand, red light glinting in the round glasses, watching the console with a look that is both tempted and wary." width="1344" height="756" loading="lazy" decoding="async" />
  <figcaption>Imagining five tools behind one lens</figcaption>
</figure>

So I drew the line between what to merge and what to keep apart by permission. The experience can be one thing, but the processes that exercise permissions stay separate.

- **Merge, since these hold no permissions.** The Swiftail transport layer, read-only context about which screen I'm looking at and how I'm connected, and a unified append-only log of requests and approvals. None of these can produce an approval even if tampered with.
- **Merge, and keep off the Mac.** The approval screen and the signing key. Instead of a Mac screen the agent can drive, they belong together on one trusted device that shows requester, target, duration and scope, and signs. An "allow" typed in chat is not a signature, so no tool accepts it.
- **Keep apart, since these exercise permissions.** The pairing trust root and delegation settings, the secret broker (RemoteSudo), AX automation (Mac Pilot) and the handoff browser session (BrowserHub). Each of the four runs as its own process and verifies the trusted device's signature itself.

This split still has limits. macOS system permission dialogs can be handled only on the Mac's screen, so they still have to be blocked through Mac Pilot's protected-target list. And the more approvals converge on one iPhone, the more first-time registration and lost-device recovery become the trust root for everything. Whether to merge into a single node per device will be decided by real-device memory and network-switch measurements. Whether a unified approval screen reduces approval fatigue will be decided by approval round-trip measurements.

For now, I'll keep deciding myself whether to trust a new device. In the logs, I was the one who asked first to loosen the boundary, and I'm likely to do it again. My own HAL stays a joke in a picture. In practice I'll keep the permission-exercising processes apart and keep measuring. What's left is to put the boundary in code instead of in the prompt, so that the next time I ask to loosen it, the request doesn't get through.
