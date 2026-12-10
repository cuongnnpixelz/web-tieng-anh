# 03 — Audio Data Model

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`  
> **Goal**: Support all TOEIC audio packaging formats in `TestVersion` without ever modifying `AudioEngine` code when new tests are added.

---

## 1. Comparison of TOEIC Audio Granularities

| Granularity | Description | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **1. Single Full-Listening Audio** | One ~45-min MP3 for all 100 Listening questions. | Easiest to author from raw test CDs; zero gaps between tracks. | Huge single download; hard to Practice single Part/question without timestamp slicing; fragile if user jumps around. |
| **2. Per-Part Audio** | 4 files (`Part 1`..`Part 4`). | Clean Part-level practice. | Still requires timestamps to jump to Q15 vs Q28 in Part 2/3/4. |
| **3. Per-Question / Per-Group Audio** *(Recommended Primary)* | 1 file per standalone question (Part 1, 2) + 1 file per `QuestionGroup` (Part 3, 4). | Small payloads (~100–400 KB), instant lazy loading, effortless Part/question practice, zero timestamp drift. | More files to manage in `MediaAsset` / Import (`M20`/`M21`). |
| **4. Audio Sprite + Timestamp Markers** | Shared file (Full or Part) + `start_ms` / `end_ms` per `Question` or `QuestionGroup`. | Supports legacy single-file imports while still enabling Practice jumps. | Requires accurate `start_ms`/`end_ms` cue metadata and Range-request seeking. |
| **5. Directions Audio** | Optional intro audio per `Part` (`part_directions_asset_id`). | Authentic exam feel in `full_test`. | Should be skippable in `practice` mode. |

---

## 2. Flexible Data-Driven `AudioSegment` Contract

To support **both** granular per-question/per-group files **and** timestamp-sliced Part/Full files uniformly, `AudioQueue` consumes a normalized `AudioTrackSpec` derived purely from `MediaAsset` + `Question`/`QuestionGroup` metadata:

| Field | Type | Description |
| :--- | :--- | :--- |
| `track_id` | `string` | Unique key (`part_{n}`, `group_{id}`, or `question_{id}`). |
| `asset_id` | `string` | Reference to `MediaAsset` (`url`, `mime_type`, `duration_ms`). |
| `scope` | `enum` | `directions` \| `question` \| `question_group` \| `part` \| `full_listening` |
| `target_part` | `1..4` | Listening Part number. |
| `question_ids` | `string[]` | Ordered question IDs covered while this track plays. |
| `start_ms` | `number \| null` | `0` for standalone file; cue start offset if sliced from larger file. |
| `end_ms` | `number \| null` | `null` (play to EOF) for standalone file; cue end offset if sliced. |
| `is_skippable` | `boolean` | `true` for `directions` in `practice`, `false` for exam items in `full_test`. |

### Why This Works Zero-Code
- If Admin uploads **per-question/group MP3s**, `start_ms = 0, end_ms = null`.
- If Admin imports **a single Part/Full MP3 with timestamps**, `start_ms` and `end_ms` define the slice.
- `AudioController` executes the exact same play/stop boundary logic without any `if (testId === ...)` branching.
