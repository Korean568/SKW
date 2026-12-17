# NET: multiplayer join fix (SKW 2.12.4 / TKW 1.0.4 source; versions NOT bumped)

Worktree /home/user/wt/net, branch worktree-wf_e5e9d769-34f-1, based on 0d648b0 (TKW 1.01 / SKW 2.12.3).

## Field symptom
Guest: "방장 게임이 응답하지 않아요" with `SIG✓ ANS✗ P2P– RLY– · host 1 · srflx 1 · relay 0`.
The guest's signalling socket was open and its OFFER went out, but in 30 s it got no ANSWER and no EXPIRE.
Every host path that receives an OFFER answers, so the OFFER never reached the host game, or the ANSWER was lost on the way back.

## Most likely root causes (cannot be proven against the real cloud from here)
1. **The host's PeerJS WebSocket was a zombie.** The NAT or router dropped an idle socket, a laptop slept, or the app or tab went to the background.
   The PeerJS server still thinks the host is registered. It writes the OFFER into a dead socket, so no EXPIRE comes back. The host page sees no `onclose` for minutes.
   Old code had no way to find this out. Chrome background-tab timer throttling made it worse: the heartbeat `setInterval` stretches to about 1 per minute, which drops the server's alive-timeout, which leads to redial gaps, with the backoff timers also throttled.
2. **A single, unconfirmed OFFER.** Any one lost message (zombie socket, cloud instance hiccup, Cloudflare anycast/regional instance) meant a 30 s wait and then failure. The guest never retried.
3. Only one signalling provider, with no independent second path.

## Changes (source/mod_net.js shared; TKW wrapper mod_tkwnet.js; lobby texts)
- **Guest OFFER retry (goal 2):** no answer in 4 s → the same OFFER (same connectionId) every 3 s until answered or JT.
  - The host keeps `OF[src|cid]` and re-sends the stored ANSWER (sdp or deny), so a retry never creates a second peer. New answers carry `dd:1`, which old clients ignore.
  - Old hosts (2.12.2-2.12.3 / TKW 1.0.0-1.0.3) re-answer a repeated OFFER with a new SDP. If the guest then sees a different second answer without `dd`, it re-offers once with a new cid and stops retrying ("heal").
  - Old TKW host `full` on a retry → the guest waits 3 s for the real answer.
  - Host build error → immediate `deny 'herr'` (new message, KO and EN).
- **Host link health (goal 1):** the host self-pings every 6 s on each link, and at once on visibilitychange→visible and on `online`.
  - On PeerJS this is a CANDIDATE `{sp}` to its own id; the server forwards dst=self, verified on peer@1.0.2. On MQTT it is a publish to its own topic.
  - A link that has echoed before and misses one echo for 5 s gets a forced redial with the same id and token. A link that never echoes stops pinging after 3 misses.
  - Heartbeat, self-ping, redial backoff and MQTT ping all run on a Blob-URL Worker clock (500 ms), with a `setInterval` fallback. The Worker clock also nudges the 50 ms pump.
  - `G.net.health()` and the event 'health' drive a host room-screen line in KO and EN, with the code part in a `data-i18n-skip` span.
- **Second provider, MQTT 3.1.1 over wss (goal 3):** minimal client in mod_net (CONNECT, SUBSCRIBE, PUBLISH QoS0, PINGREQ, binary framing, subprotocol 'mqtt').
  - Brokers: `MQB = [broker.emqx.io:8084, broker.hivemq.com:8884]`, used in parallel.
  - Topics are `skw2|tkw3/<frag>/h` and `.../g/<guest>`. The room key comes from PBKDF2 of game/code: a topic fragment plus an AES-GCM key, so code, SDP and IP are not readable on the public broker.
  - The host does a WHO/HERE code-collision probe.
  - The hub listens on all links and sends the OFFER on all. It answers on the link the OFFER arrived on (deduped across links), and routes later traffic over the links the peer used. The relay works over either link, ≤ 4 KB per publish.
- **Diagnostics (goal 4):** `SIG pj✓ mq✓ ANS✓(mq) P2P✓ RLY– · host … · in N`.
  - `in N` (host only) = number of distinct OFFERs that reached the host.
  - `diag()` adds pv, av, oin, oall, odup, ors, adup, heal, rd, spm, and `hs` per link.
- Test switches (localhost only): `?netmq= ?netpj=0 ?netbh=pj,mq ?netretry=0`, plus `G.net.T {bh, wake, zombie, drop}`.
- PROTO stays 6. Wire formats are unchanged except additive fields (`dd`, `sp`), which old clients ignore.

## Tests (new: source/mqsrv.js = aedes+ws broker from SKW_MQ, outside the repo; sections `mq` in both suites)
See the report table. Old-client interop is proven by serving the released 0d648b0 mod_net.js (and mod_tkwnet.js for TKW) to some pages, in both directions, including the old-host heal path.

## Risks
- Public MQTT brokers can be blocked on school/office networks, rate-limited or down. PeerJS still works alone; each link fails independently.
- The real cloud behaviour (EXPIRE, multi-instance) is untested here: the container blocks WebSocket upgrades to the internet. A real-network smoke test is needed before or right after release: two machines, two different networks.
- The broker certificates and hostnames are hardcoded in `MQB`. If a broker goes away, edit that one constant.
- Each host and guest opens 3 WebSockets while signalling, and the host self-pings every 6 s on each link: small but nonzero load on public services.
- Some old-host interop paths cost one extra round trip (heal), adding about 5-10 s on very slow first answers.

## Test results (final source = 3f0c902; same tree as 5bc2949)
| Run | Result |
|---|---|
| verify_online.js mq (new, SKW) | 26/26 PASS (94 s) |
| verify_tkw_online.js mq (new, TKW) | 27/27 PASS (71 s) |
| verify_online.js p3 s2 s3 s4 s5 relay | all PASS except 2 s3 gameplay checks ("s3 적 총탄 → 손님", "s3 ③ 보이기만 v3"). Released base 0d648b0 fails the same s3 check under the same load (plus 1 more), so these are pre-existing/load-related, not caused by the net change. relay: all PASS |
| verify_tkw_online.js (full, includes mq) | 431 PASS, 0 FAIL (822 s) |
| verify_nodlg.js | all PASS |
| Ship War build vs shipwar/index.html | byte-identical (no mod_net) |
| node --check, all edited files | OK |
Not run: NET_RELAY=1 runs. The suites ran directly with nice, not through hx: the heavy locks were held by blender jobs for 20+ minutes.
