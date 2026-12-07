# Chess Coach

Chess Coach is an installable web-app prototype for tracking an over-the-board game. It can compare camera views of the board to suggest a move, let you confirm it, and highlight a basic local move suggestion.

## Detect a move with the camera

1. Mount the phone above the board and keep it steady. Use a standard board orientation with White's back rank along the bottom of the camera view.
2. Tap **Start camera**, allow camera access, then tap **Calibrate board**.
3. Tap the four board corners clockwise: top-left (`a8`), top-right (`h8`), bottom-right (`h1`), bottom-left (`a1`).
4. The digital board starts from the standard opening position. Tap **Capture position** only when the real board matches it (manually enter earlier moves first if joining a game in progress).
5. When it is your turn, the camera view marks the suggested source square green (**FROM**) and destination square yellow (**TO**). Tap **Watch for moves** to monitor the board automatically. Or, after a physical move is finished and hands are clear, tap **Check for move** for a one-time scan. Confirm any suggested move.

Camera frames are processed locally in the browser. The prototype compares changed square images against legal moves; it does not identify piece shapes. Keep lighting and camera position steady, and verify every detection. If you enter a move by tapping the digital board, capture the real-board position again before the next camera check.

## Install on an iPhone

The app must be served from an HTTPS website; opening the files directly or using a plain HTTP address on the phone will not enable camera access or offline installation.

One way to publish it is GitHub Pages:

1. Create a GitHub repository for the app.
2. Upload the files in this folder to the repository's top level.
3. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select the `main` branch and `/ (root)`, then save.
4. When GitHub Pages shows the site URL, open it in **Safari** on the iPhone.
5. Tap **Share → Add to Home Screen**.

After the first successful load, the app shell is cached for offline use. When publishing future code changes, increment `CACHE_NAME` in `service-worker.js` so installed copies refresh their offline files.

## Update the published app

The GitHub Pages site does not update when files change on your computer. In the same repository, choose **Add file → Upload files**, upload the files from this folder again (including the new `vision.js`), and commit the changes to `main`. GitHub Pages will deploy the update; reopen the site on your iPhone after deployment completes.

## Local development

The camera and install features require a secure origin. Use HTTPS hosting (or `localhost` while testing); opening `index.html` directly or serving it from a plain HTTP address on your phone will not enable those browser features.

For local development on a computer with Python, run `py -m http.server 8000`, then open `http://localhost:8000` on that computer.

## Current prototype limits

- Camera move detection is experimental and expects a steady, calibrated view; ambiguous changes need manual correction.
- It tracks changed squares against the current digital position rather than recognizing each piece from its appearance.
- Suggestions use a shallow local search, not a strong chess engine.
- This is a web app, not an App Store IPA.
