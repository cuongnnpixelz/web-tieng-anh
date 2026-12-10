# 04 — Audio State Machine

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`

---

## 1. Audio Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: loadTrack(trackSpec)
    Loading --> Ready: canplay / metadata loaded
    Loading --> Error: network/404 after max retries
    Loading --> Idle: abort / question changed

    Ready --> Playing: play() / autoplay
    Ready --> Paused: autoplay blocked (NotAllowedError)

    Playing --> Paused: pause() [if Policy allows]
    Playing --> Buffering: waiting (network stall)
    Playing --> Seeking: seek(ms) [if Policy allows]
    Playing --> Ended: currentTime >= end_ms or EOF
    Playing --> Error: media decode/network error

    Buffering --> Playing: canplaythrough / resumed
    Buffering --> Error: timeout / max retries exceeded

    Paused --> Playing: play()
    Paused --> Seeking: seek(ms) [if Policy allows]
    Paused --> Idle: unload / track changed

    Seeking --> Playing: seeked (was playing)
    Seeking --> Paused: seeked (was paused)

    Ended --> Loading: auto-advance next track in AudioQueue
    Ended --> Playing: replay() [Practice only]
    Ended --> Idle: queue complete / switch to Reading

    Error --> Loading: manual retry()
    Error --> Idle: skip / continue test
```

---

## 2. Coordination with `TestEngine`

1. **Single Active Track**: Calling `loadTrack()` on question/Part change ALWAYS runs `stop & dispose` on the previous track first — preventing overlapping audio.
2. **Auto-Advance in `full_test`**: When `Playing -> Ended`, `AudioController` notifies `TestEngine` to advance to the next `Question`/`QuestionGroup` in `AudioQueue` (or transition from Listening Part 4 to Reading Part 5).
3. **Auto-Advance in `practice`**: User controls navigation manually; `Ended` stays on the current item with `Replay` enabled.
