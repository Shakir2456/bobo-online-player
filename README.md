# BOBO ONLINE PLAYER

A modern web video player that streams videos from URLs, supports many formats, converts MPG/MPEG in-browser, and tracks watch history per user.

## Features
- Paste any video URL to stream (no download required).
- Format support: MP4, WebM, OGG, M3U8 (HLS), MOV, AVI, MKV, MPG/MPEG (with automatic conversion), plus common variants.
- MPG/MPEG conversion via FFmpeg.wasm (falls back to native playback if conversion unavailable).
- YouTube-like controls: play/pause, mute, volume slider, seek/progress bar, skip ±10s, fullscreen, Picture-in-Picture, playback speed, keyboard shortcuts.
- Resume system: saves playback position per URL, offers Resume/Start Over.
- Watch history: stored per user (IndexedDB via LightSQL wrapper), viewable in History panel with progress and quick-play.
- Responsive dark UI; custom overlay, loading and error states; conversion progress overlay.

## Keyboard Shortcuts
- Space: Play/Pause
- F: Fullscreen
- M: Mute/Unmute
- Arrow Left/Right: Seek ±10s
- Arrow Up/Down: Volume ±10

## Files
- `index.html` — main page and layout
- `style.css` — styling and responsive layout
- `script.js` — player logic, FFmpeg.wasm integration, resume/history
- `lightsql-wrapper.js` — lightweight LightSQL-compatible wrapper on IndexedDB
- `favicon.svg` — app icon

## How to Run
1. Open `index.html` in a modern browser (Chrome/Edge/Firefox recommended).
2. Paste a video URL and click **Load Video**.
3. For MPG/MPEG, allow some time for FFmpeg.wasm to load and convert.

## Watch History & Storage
- Uses IndexedDB via `lightsql-wrapper.js`.
- Per-user history (auto-generated user ID stored in localStorage).
- Keeps recent entries with last position, duration, format, and timestamp.

## Notes on MPG/MPEG
- Conversion happens in-browser; large files may take time or exceed memory.
- Requires CORS access to the video URL for conversion fetch.
- If conversion fails, try a different browser or convert to MP4 (H.264/AAC).

## Development Tips
- No build step needed; all dependencies are CDN/inline.
- To adjust FFmpeg.wasm versions or core paths, see `script.js` (initFFmpeg).
- To change colors or theming, edit CSS variables in `style.css`.

## Credits
Developed by Shakir Hossain. README generated for BOBO ONLINE PLAYER.
