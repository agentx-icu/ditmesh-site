# Local rhythm and first-contact guide — 2026-11-25

Goal: let a visitor experience recorded press/release timing, then understand how to complete a real CQ/reply with a known friend. This does not implement browser messaging.

Implementation: `assets/rhythm-demo.js` keeps measurement, standardization and Web Audio ownership independent from the site's release resolver. The initial CQ fixture is clearly illustrative; the visitor's own holds replace it in memory, with a 16-mark/30-second bound. The standard comparison retains the same marks and gap categories at 10 WPM. The fixed 240 ms dit/dah threshold is explained, and the demo is not labelled an assessment. Pointer cancellation, keyboard blur, hidden-page and Escape stop work; a stopped pending AudioContext resume cannot later start a tone. No automatic sound, tracking, microphone access or persisted rhythm data.

The English and Chinese pages include a real first-contact guide: exchange Tox ID/QR and explicitly accept, self-key then choose the friend, send CQ and receive a real R reply, compare original timing when available. Queued, sent and delivered are defined separately. A group receipt means at least one member; background suspension and offline peers are visible limitations.

Actual verification:

- Baseline and final `python3 tools/check_site.py`: passed.
- `node --test tests/rhythm-demo.test.cjs`: 6 passed; before implementation the test could not load the missing production module. Covers same-mark normalization, actual hold/gap preservation, bounded malformed input, cancellation during audio unlock and scheduling/teardown. Independent review reproduced an obsolete rejected audio unlock stopping a newer sample; both mounted-controller and browser fault-injection regressions now guard request ownership on success and failure.
- `NODE_PATH=/tmp/ditmesh-browser-check/node_modules node tests/browser-rhythm.cjs`: passed in installed headless Chrome for English and Chinese at 390×844 with reduced motion, plus desktop 1280×900. Explicit Web Audio play/stop and completion states, Space key capture, pointer capture, reset, blocked GitHub API, no horizontal overflow and three guide steps passed with no page errors. No-JavaScript at 320×568 kept audio controls disabled and the full guide readable.
- Generated English/Chinese pages regenerated using the existing build script. Screenshots were inspected from `/tmp/ditmesh-browser-check/screenshots/`; no generated binaries/screenshots are committed.

This run verifies browser behavior and app widget paths, not a real two-person public-network session, physical phone audio, or that a human heard the sound. The app repository contains a consent-based three-pair task script and blank local evidence template. No participants were contacted or invented.

中文说明：此功能仅在标签页内记录按下/松开时序，初始 CQ 明确为示例，不声称是某人的录音。用户可拍发自己的节奏并与标准节奏比较；没有麦克风、上传、持久保存或浏览器 Tox 连接。两种语言的音频状态、键盘/指针操作、清除、无 API/无 JS 回退及手机布局已经验证，真实搭档、公网和物理手机仍需另外记录实际证据。
