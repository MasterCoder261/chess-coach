# Chess Coach

Chess Coach is an installable web-app prototype for keeping track of an over-the-board game. It can show a live camera preview, let you record moves by tapping the digital board, and highlight a basic local move suggestion.

## Install on an iPhone

The app must be served from an HTTPS website; opening the files directly or using a plain HTTP address on the phone will not enable camera access or offline installation.

One way to publish it is GitHub Pages:

1. Create a GitHub repository for the app.
2. Upload the files in this folder to the repository's top level.
3. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select the `main` branch and `/ (root)`, then save.
4. When GitHub Pages shows the site URL, open it in **Safari** on the iPhone.
5. Tap **Share → Add to Home Screen**.

After the first successful load, the app shell is cached for offline use. When publishing future code changes, increment `CACHE_NAME` in `service-worker.js` so installed copies refresh their offline files.

## Local development

The camera and install features require a secure origin. Use HTTPS hosting (or `localhost` while testing); opening `index.html` directly or serving it from a plain HTTP address on your phone will not enable those browser features.

For local development on a computer with Python, run `py -m http.server 8000`, then open `http://localhost:8000` on that computer.

## Current prototype limits

- The camera is only a preview; it does not detect the board, pieces, or opponent moves.
- Record each move on the digital board by tapping its source square and destination.
- Suggestions use a lightweight local heuristic, not a strong chess engine.
- This is a web app, not an App Store IPA.
