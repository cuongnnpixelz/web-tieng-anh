# 02 — Audio Engine Requirements (`M08`)

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`  
> **Target Module**: `M08 – Audio Engine`  
> **Note**: Live player behavior on reference sites is `NOT VERIFIED (Blocked by Login Gate)`. Requirements below define the target architecture for `TOEIC-PRACTICE`.

---

## 1. Mode-Specific Audio Capabilities

| Capability | `full_test` / `mini_test` | `practice` |
| :--- | :--- | :--- |
| **Autoplay on Part/Question entry** | Yes (if browser allows; otherwise prominent `Bắt đầu nghe` prompt) | Optional / Manual Play |
| **Play / Pause** | Play allowed; Pause disabled or restricted to system interruption | Full Play / Pause |
| **Replay (`Nghe lại`)** | **Disabled** (matches standard TOEIC rule `EV-03`) | **Enabled** |
| **Seek (`Tua tiến / lùi`)** | **Disabled** (progress bar read-only) | **Enabled** (`-5s / +5s` + scrub bar) |
| **Volume & Mute** | Enabled | Enabled |
| **Playback Speed (`0.75x–1.5x`)** | Locked at `1.0x` | Enabled (`0.75x`, `1.0x`, `1.25x`, `1.5x`) |
| **Progress Display** | Current time / Total duration | Current time / Total duration + interactive scrub |
| **Group Audio (`Part 3/4`)** | Single shared audio plays across all 3 questions in group | Same, with replay/seek |

---

## 2. Loading, Preloading & Performance Strategy

1. **Lazy Loading**: Never preload all 100 Listening audio files at session start. Load only the active item/group audio on demand.
2. **Lookahead Preloading (`N + 1`)**: Once current audio reaches `Ready` or `Playing`, preload metadata/first chunk of the **next** question/group audio in `AudioQueue`.
3. **Request Cancellation**: When user jumps to another question or Part (in Practice), immediately abort any pending fetch/load for the abandoned item (`AbortController` / reset audio source) so two tracks NEVER play simultaneously.
4. **Buffer & Caching**: Rely on HTTP Range requests (`206 Partial Content`) and immutable CDN/cache headers (`Cache-Control: public, max-age=31536000, immutable`) for published `MediaAsset` URLs.
5. **Bounded Retry**: On transient network error, retry up to `3` times with exponential backoff (`1s -> 2s -> 4s`) before entering `Error` state.

---

## 3. Error Handling & Edge-Case Recovery

| Scenario | Required Handling |
| :--- | :--- |
| **Missing Audio (`404`)** | Log error, display clear non-blocking fallback (`Không tìm thấy file audio`), allow user to continue test or report issue. |
| **Network Drop / Buffering** | Transition to `Buffering`, show spinner, pause timer ONLY if policy allows (never extend `full_test` deadline silently unless explicitly configured). |
| **Browser Autoplay Blocked** | Catch `NotAllowedError`, enter `Paused` with high-visibility `"Nhấn để phát Audio"` CTA; do not lose audio position. |
| **Page Reload (`F5`)** | `AudioSessionRecovery` restores `current_audio_id` and `last_position_seconds` (in `practice` resumes position; in `full_test` follows strict mode policy). |
| **Mobile Background / Lock Screen** | Listen to `visibilitychange` and audio `pause` events; avoid duplicate playback on wake. |

---

## 4. Conceptual Component Architecture (8 Components)

1. **`AudioController`**: Public facade called by `TestEngine` (`load()`, `play()`, `pause()`, `seek()`, `setRate()`, `dispose()`).
2. **`AudioQueue`**: Resolves ordered playback items from `TestVersion` Listening Parts (`Part 1–4` + optional directions).
3. **`AudioPlayerState`**: Reactive state store (`status`, `currentTime`, `duration`, `bufferedPercent`, `playbackRate`, `error`).
4. **`AudioPreloadManager`**: Prefetches `next` item in `AudioQueue` and cancels stale preloads.
5. **`AudioProgressManager`**: Emits throttled progress ticks (`every 1–2s`) to `SessionEngine`.
6. **`AudioErrorHandler`**: Implements bounded retry (`max 3`), autoplay-block detection, and user-facing error states.
7. **`AudioModePolicy`**: Enforces mode rules (`canPause`, `canSeek`, `canReplay`, `allowedRates`, `autoplay`).
8. **`AudioSessionRecovery`**: Restores audio item + offset from `SessionEngine` after reload/reconnect.
