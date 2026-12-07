import {
  findChangedSquares,
  interpolateBoardPoint,
  matchChangedSquares
} from "./vision.js";

(() => {
  "use strict";

  const PIECES = {
    K: "\u2654", Q: "\u2655", R: "\u2656", B: "\u2657", N: "\u2658", P: "\u2659",
    k: "\u265a", q: "\u265b", r: "\u265c", b: "\u265d", n: "\u265e", p: "\u265f"
  };
  const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const FILES = "abcdefgh";
  const initialBoard = () => [
    ..."RNBQKBNR", ..."PPPPPPPP", ...Array(32).fill(null), ..."pppppppp", ..."rnbqkbnr"
  ];

  const game = {
    board: initialBoard(),
    turn: "w",
    player: "w",
    castling: { K: true, Q: true, k: true, q: true },
    ep: -1,
    selected: -1,
    suggestion: null,
    history: [],
    camera: null
  };
  const cameraBoard = {
    corners: null,
    calibrationPoints: [],
    calibrating: false,
    baseline: null,
    pendingFingerprint: null,
    watchRequested: false,
    watchTimer: null,
    watchObservation: null,
    watchStableCount: 0,
    watchFingerprint: null,
    frameCanvas: document.createElement("canvas")
  };

  const root = document.createElement("main");
  root.id = "chess-coach";
  document.body.replaceChildren(root);
  document.documentElement.style.cssText = "min-height:100%;background:#101512";
  document.body.style.cssText = "margin:0;min-height:100vh;background:#101512;color:#f2f4ef;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
  root.innerHTML = `
    <style>
      #chess-coach{--panel:#1a211d;--muted:#9ba79e;--accent:#b7ed76;max-width:1120px;margin:auto;padding:24px;box-sizing:border-box;touch-action:manipulation}
      #chess-coach *{box-sizing:border-box}
      #chess-coach [hidden]{display:none!important}
      #chess-coach .top{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:20px}
      #chess-coach .top-actions{display:flex;align-items:center;gap:14px}
      #chess-coach h1{font-size:clamp(23px,4vw,34px);margin:0;letter-spacing:-.04em}
      #chess-coach .eyebrow{color:var(--accent);font-size:12px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;margin-bottom:6px}
      #chess-coach .layout{display:grid;grid-template-columns:minmax(290px,1.1fr) minmax(280px,.9fr);gap:20px}
      #chess-coach .panel{background:var(--panel);border:1px solid #29332d;border-radius:18px;padding:18px}
      #chess-coach .board-wrap{max-width:620px;margin:auto}
      #chess-coach .board{display:grid;grid-template-columns:repeat(8,1fr);aspect-ratio:1;border:5px solid #26312a;border-radius:9px;overflow:hidden}
      #chess-coach .square{position:relative;display:grid;place-items:center;min-width:0;border:0;padding:0;cursor:pointer;font-size:clamp(24px,6.6vw,64px);line-height:1}
      #chess-coach .light{background:#dce4ca;color:#172019}
      #chess-coach .dark{background:#70866a;color:#101812}
      #chess-coach .square.selected{box-shadow:inset 0 0 0 5px #f4d35e;z-index:1}
      #chess-coach .square.legal-target:after{content:"";position:absolute;width:18%;height:18%;border-radius:50%;background:#18231666}
      #chess-coach .coord{position:absolute;font:600 10px/1 system-ui;opacity:.72}
      #chess-coach .file{right:4px;bottom:3px}
      #chess-coach .rank{left:4px;top:3px}
      #chess-coach .board-note{color:var(--muted);font-size:12px;margin:12px 2px 0}
      #chess-coach .video-box{position:relative;aspect-ratio:4/3;background:#0d110f;border-radius:12px;overflow:hidden;margin:12px 0}
      #chess-coach video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
      #chess-coach .calibration-overlay{position:absolute;inset:0;width:100%;height:100%;z-index:2;touch-action:none}
      #chess-coach .calibration-overlay.calibrating{cursor:crosshair}
      #chess-coach .section-title{font-size:17px;font-weight:700;margin:0 0 8px}
      #chess-coach .status{font-size:14px;line-height:1.5;color:#d9e0da;min-height:44px}
      #chess-coach .suggestion{background:#263628;border:1px solid #3a523b;border-radius:12px;padding:14px;margin:12px 0}
      #chess-coach .move{font-size:24px;font-weight:750;color:var(--accent);margin-top:4px}
      #chess-coach .controls{display:flex;flex-wrap:wrap;gap:9px;margin-top:12px}
      #chess-coach button,#chess-coach select{font:600 14px system-ui;border-radius:9px;padding:10px 13px}
      #chess-coach button{border:1px solid #3b4940;background:#29352d;color:#f2f4ef;cursor:pointer}
      #chess-coach button.primary{background:var(--accent);border-color:var(--accent);color:#142010}
      #chess-coach button:disabled{opacity:.5;cursor:not-allowed}
      #chess-coach select{background:#131915;color:#f2f4ef;border:1px solid #3b4940}
      #chess-coach .small{color:var(--muted);font-size:12px;line-height:1.5;margin:12px 0 0}
      #chess-coach .turn{display:inline-flex;align-items:center;gap:8px;color:#dce5dc;font-size:13px;margin:10px 0 0}
      #chess-coach .dot{width:9px;height:9px;background:var(--accent);border-radius:50%}
      @media(max-width:760px){#chess-coach{padding:16px}.layout{grid-template-columns:1fr!important}.board{max-width:560px;margin:auto}.panel{padding:14px}}
      @media(max-width:420px){#chess-coach .top{align-items:flex-start}#chess-coach .top-actions{align-items:flex-end;flex-direction:column-reverse;gap:8px}#chess-coach .top-actions .turn{margin:0}}
    </style>
    <header class="top">
      <div><div class="eyebrow">Over-the-board companion</div><h1>Chess Coach</h1></div>
      <div class="top-actions">
        <button id="install-button" type="button">Install</button>
        <label class="turn"><span class="dot"></span><span id="turn-label"></span></label>
      </div>
    </header>
    <div class="layout">
      <section class="panel">
        <h2 class="section-title">Camera-tracked game position</h2>
        <div class="board-wrap"><div class="board" id="board" role="grid" aria-label="Camera-tracked chess position"></div></div>
        <p class="board-note">This mirrors the game state tracked from camera-detected moves. You can also tap a piece and its destination to correct it manually.</p>
      </section>
      <aside class="panel">
        <h2 class="section-title">Camera view</h2>
        <div class="video-box" id="video-box">
          <video id="video" autoplay muted playsinline hidden></video>
          <canvas id="calibration-overlay" class="calibration-overlay" hidden></canvas>
        </div>
        <div class="controls">
          <button class="primary" id="camera-button">Start camera</button>
          <button id="calibrate-button" disabled>Calibrate board</button>
          <button id="capture-position-button" disabled>Capture board baseline</button>
          <button id="watch-button" disabled>Watch for moves</button>
          <button id="detect-move-button" disabled>Check for move</button>
          <button id="undo-button">Undo</button>
          <button id="reset-button">Reset board</button>
        </div>
        <p class="small" id="camera-help">Set the phone steady over the board. Calibrate by tapping its corners clockwise from the top-left (a8), with White’s back rank along the bottom of the screen. Capture a camera baseline, then tap Watch for moves to track both players. Suggest move also scans the camera before choosing a move.</p>
        <div class="status" id="camera-status" role="status" aria-live="polite"></div>
        <div class="controls" id="detected-moves"></div>
        <div class="suggestion">
          <div class="section-title">Your suggested move</div>
          <div class="move" id="move-label">Waiting for position</div>
          <div class="status" id="status" role="status" aria-live="polite"></div>
        </div>
        <div class="controls">
          <label for="player-side">You play</label>
          <select id="player-side"><option value="w">White</option><option value="b">Black</option></select>
          <button class="primary" id="suggest-button">Suggest move</button>
        </div>
        <p class="small">The camera tracks changed squares against the current game position; it does not identify piece types or recognize an arbitrary starting position. Start from the standard setup (or enter earlier moves manually). Watch for moves automatically applies a stable, unambiguous legal move; ambiguous detections still need confirmation. Suggestions use a shallow local search, not a tournament-strength engine.</p>
      </aside>
    </div>`;

  const boardEl = root.querySelector("#board");
  const statusEl = root.querySelector("#status");
  const moveEl = root.querySelector("#move-label");
  const videoEl = root.querySelector("#video");
  const overlayCanvas = root.querySelector("#calibration-overlay");
  const overlayContext = overlayCanvas.getContext("2d");
  const cameraStatusEl = root.querySelector("#camera-status");
  const detectedMovesEl = root.querySelector("#detected-moves");
  const calibrateButton = root.querySelector("#calibrate-button");
  const capturePositionButton = root.querySelector("#capture-position-button");
  const watchButton = root.querySelector("#watch-button");
  const detectMoveButton = root.querySelector("#detect-move-button");
  let pendingInstallPrompt = null;

  function color(piece) { return piece && (piece === piece.toUpperCase() ? "w" : "b"); }
  function xy(square) { return [square % 8, Math.floor(square / 8)]; }
  function squareName(square) { const [x, y] = xy(square); return FILES[x] + (y + 1); }
  function setCameraStatus(message) {
    if (cameraStatusEl.textContent !== message) cameraStatusEl.textContent = message;
  }
  function updateCameraControls() {
    calibrateButton.disabled = !game.camera;
    capturePositionButton.disabled = !game.camera || !cameraBoard.corners || cameraBoard.calibrating;
    watchButton.disabled = !game.camera || !cameraBoard.baseline;
    watchButton.textContent = cameraBoard.watchRequested ? "Stop watching" : "Watch for moves";
    detectMoveButton.disabled = !game.camera || !cameraBoard.corners || !cameraBoard.baseline;
  }
  function videoMapping() {
    const rect = overlayCanvas.getBoundingClientRect();
    if (!videoEl.videoWidth || !videoEl.videoHeight || !rect.width || !rect.height) return null;
    const scale = Math.min(rect.width / videoEl.videoWidth, rect.height / videoEl.videoHeight);
    return {
      rect,
      scale,
      offsetX: (rect.width - videoEl.videoWidth * scale) / 2,
      offsetY: (rect.height - videoEl.videoHeight * scale) / 2
    };
  }
  function sourceToDisplay(point, mapping) {
    return {
      x: mapping.offsetX + point.x * mapping.scale,
      y: mapping.offsetY + point.y * mapping.scale
    };
  }
  function drawSuggestedCameraMove(mapping) {
    if (!cameraBoard.corners || !game.suggestion) return;
    const drawSquare = (square, label, fill, stroke) => {
      const file = square % 8, rank = Math.floor(square / 8), topRow = 7 - rank;
      const boardPoints = [
        [file / 8, topRow / 8],
        [(file + 1) / 8, topRow / 8],
        [(file + 1) / 8, (topRow + 1) / 8],
        [file / 8, (topRow + 1) / 8]
      ];
      const points = boardPoints.map(([u, v]) =>
        sourceToDisplay(interpolateBoardPoint(cameraBoard.corners, u, v), mapping));
      overlayContext.beginPath();
      overlayContext.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach(point => overlayContext.lineTo(point.x, point.y));
      overlayContext.closePath();
      overlayContext.fillStyle = fill;
      overlayContext.fill();
      overlayContext.strokeStyle = stroke;
      overlayContext.lineWidth = 3;
      overlayContext.stroke();

      const squareWidth = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
      const fontSize = Math.max(7, Math.min(10, squareWidth * 0.2));
      const center = sourceToDisplay(
        interpolateBoardPoint(cameraBoard.corners, (file + 0.5) / 8, (topRow + 0.22) / 8),
        mapping
      );
      overlayContext.font = `bold ${fontSize}px system-ui`;
      overlayContext.textAlign = "center";
      overlayContext.textBaseline = "middle";
      const badgeWidth = overlayContext.measureText(label).width + 6;
      const badgeHeight = fontSize + 4;
      overlayContext.fillStyle = "rgba(16,21,18,0.88)";
      overlayContext.fillRect(center.x - badgeWidth / 2, center.y - badgeHeight / 2, badgeWidth, badgeHeight);
      overlayContext.fillStyle = "#ffffff";
      overlayContext.fillText(label, center.x, center.y);
    };

    drawSquare(game.suggestion.from, "FROM", "rgba(72,245,154,0.34)", "#48f59a");
    drawSquare(game.suggestion.to, "TO", "rgba(255,209,102,0.4)", "#ffd166");
  }
  function displayToSource(clientX, clientY) {
    const mapping = videoMapping();
    if (!mapping) return null;
    const x = clientX - mapping.rect.left - mapping.offsetX;
    const y = clientY - mapping.rect.top - mapping.offsetY;
    const sourceX = x / mapping.scale;
    const sourceY = y / mapping.scale;
    if (sourceX < 0 || sourceY < 0 || sourceX >= videoEl.videoWidth || sourceY >= videoEl.videoHeight) return null;
    return { x: sourceX, y: sourceY };
  }
  function drawCalibrationOverlay() {
    const rect = overlayCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pixelRatio = Math.max(1, window.devicePixelRatio || 1);
    const width = Math.round(rect.width * pixelRatio);
    const height = Math.round(rect.height * pixelRatio);
    if (overlayCanvas.width !== width || overlayCanvas.height !== height) {
      overlayCanvas.width = width;
      overlayCanvas.height = height;
    }
    overlayContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    overlayContext.clearRect(0, 0, rect.width, rect.height);
    const mapping = videoMapping();
    if (!mapping) return;

    const points = cameraBoard.corners || cameraBoard.calibrationPoints;
    const displayed = points.map(point => sourceToDisplay(point, mapping));
    if (displayed.length > 1) {
      overlayContext.beginPath();
      overlayContext.moveTo(displayed[0].x, displayed[0].y);
      for (let index = 1; index < displayed.length; index++) {
        overlayContext.lineTo(displayed[index].x, displayed[index].y);
      }
      if (cameraBoard.corners) overlayContext.closePath();
      overlayContext.strokeStyle = "#b7ed76";
      overlayContext.lineWidth = 3;
      overlayContext.stroke();
    }
    drawSuggestedCameraMove(mapping);
    displayed.forEach((point, index) => {
      overlayContext.beginPath();
      overlayContext.arc(point.x, point.y, 7, 0, Math.PI * 2);
      overlayContext.fillStyle = "#b7ed76";
      overlayContext.fill();
      overlayContext.fillStyle = "#101512";
      overlayContext.font = "bold 12px system-ui";
      overlayContext.textAlign = "center";
      overlayContext.textBaseline = "middle";
      overlayContext.fillText(String(index + 1), point.x, point.y);
    });
  }
  function captureCameraFingerprint() {
    if (!game.camera || !cameraBoard.corners || videoEl.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      throw new Error("Start the camera and calibrate all four board corners first.");
    }
    const sourceWidth = videoEl.videoWidth;
    const sourceHeight = videoEl.videoHeight;
    const scale = Math.min(1, 640 / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const frameCanvas = cameraBoard.frameCanvas;
    if (frameCanvas.width !== width || frameCanvas.height !== height) {
      frameCanvas.width = width;
      frameCanvas.height = height;
    }
    const frameContext = frameCanvas.getContext("2d", { willReadFrequently: true });
    frameContext.drawImage(videoEl, 0, 0, width, height);
    const pixels = frameContext.getImageData(0, 0, width, height).data;
    const gridSize = 12;
    const inset = 0.18;
    const span = 1 - inset * 2;
    const fingerprint = new Array(64);

    for (let row = 0; row < 8; row++) {
      for (let file = 0; file < 8; file++) {
        const samples = new Uint8Array(gridSize * gridSize * 3);
        let output = 0;
        for (let sampleY = 0; sampleY < gridSize; sampleY++) {
          for (let sampleX = 0; sampleX < gridSize; sampleX++) {
            const u = (file + inset + span * (sampleX + 0.5) / gridSize) / 8;
            const v = (row + inset + span * (sampleY + 0.5) / gridSize) / 8;
            const point = interpolateBoardPoint(cameraBoard.corners, u, v);
            const x = Math.max(0, Math.min(width - 1, Math.round(point.x * scale)));
            const y = Math.max(0, Math.min(height - 1, Math.round(point.y * scale)));
            const offset = (y * width + x) * 4;
            samples[output++] = pixels[offset];
            samples[output++] = pixels[offset + 1];
            samples[output++] = pixels[offset + 2];
          }
        }
        fingerprint[file + (7 - row) * 8] = samples;
      }
    }
    return fingerprint;
  }
  function clonePosition() {
    return {
      board: game.board.slice(),
      turn: game.turn,
      castling: { ...game.castling },
      ep: game.ep
    };
  }
  function isAttacked(position, square, by) {
    const [x, y] = xy(square), board = position.board;
    const pawnY = y + (by === "w" ? -1 : 1);
    for (const dx of [-1, 1]) {
      const px = x + dx, index = px + pawnY * 8;
      if (px >= 0 && px < 8 && pawnY >= 0 && pawnY < 8 && board[index] === (by === "w" ? "P" : "p")) return true;
    }
    for (const [dx, dy] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && board[nx + ny * 8] === (by === "w" ? "N" : "n")) return true;
    }
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
      let nx = x + dx, ny = y + dy, distance = 1;
      while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
        const piece = board[nx + ny * 8];
        if (piece) {
          if (color(piece) === by) {
            const type = piece.toLowerCase();
            if (type === "q" || (distance === 1 && type === "k") ||
                (distance === 1 && type === "b" && dx !== 0 && dy !== 0) ||
                (distance === 1 && type === "r" && (dx === 0 || dy === 0)) ||
                (type === "b" && dx !== 0 && dy !== 0) ||
                (type === "r" && (dx === 0 || dy === 0))) return true;
          }
          break;
        }
        nx += dx; ny += dy; distance++;
      }
    }
    return false;
  }
  function kingSquare(position, side) {
    return position.board.indexOf(side === "w" ? "K" : "k");
  }
  function inCheck(position, side) {
    const king = kingSquare(position, side);
    return king < 0 || isAttacked(position, king, side === "w" ? "b" : "w");
  }
  function pseudoMoves(position) {
    const moves = [], board = position.board, side = position.turn;
    const add = (from, to, extra = {}) => {
      if (to < 0 || to > 63 || color(board[to]) === side || board[to]?.toLowerCase() === "k") return;
      moves.push({ from, to, ...extra });
    };
    for (let from = 0; from < 64; from++) {
      const piece = board[from];
      if (!piece || color(piece) !== side) continue;
      const [x, y] = xy(from), type = piece.toLowerCase();
      if (type === "p") {
        const direction = side === "w" ? 1 : -1, start = side === "w" ? 1 : 6;
        const oneY = y + direction, one = x + oneY * 8;
        if (oneY >= 0 && oneY < 8 && !board[one]) {
          add(from, one, { promotion: oneY === 0 || oneY === 7 });
          const twoY = y + direction * 2;
          if (y === start && !board[x + twoY * 8]) add(from, x + twoY * 8, { doublePawn: true });
        }
        for (const dx of [-1, 1]) {
          const nx = x + dx, ny = y + direction, to = nx + ny * 8;
          if (nx < 0 || nx > 7 || ny < 0 || ny > 7) continue;
          if (color(board[to]) === (side === "w" ? "b" : "w")) add(from, to, { promotion: ny === 0 || ny === 7 });
          else if (to === position.ep) add(from, to, { enPassant: true });
        }
      } else if (type === "n" || type === "k") {
        const offsets = type === "n"
          ? [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]
          : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
        for (const [dx, dy] of offsets) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) add(from, nx + ny * 8);
        }
        if (type === "k" && !inCheck(position, side)) {
          const rank = side === "w" ? 0 : 7, kingSide = side === "w" ? "K" : "k";
          const queenSide = side === "w" ? "Q" : "q";
          if (position.castling[kingSide] && board[rank * 8 + 7] === (side === "w" ? "R" : "r") &&
              !board[rank * 8 + 5] && !board[rank * 8 + 6] &&
              !isAttacked(position, rank * 8 + 5, side === "w" ? "b" : "w") &&
              !isAttacked(position, rank * 8 + 6, side === "w" ? "b" : "w")) add(from, rank * 8 + 6, { castle: "K" });
          if (position.castling[queenSide] && board[rank * 8] === (side === "w" ? "R" : "r") &&
              !board[rank * 8 + 1] && !board[rank * 8 + 2] && !board[rank * 8 + 3] &&
              !isAttacked(position, rank * 8 + 2, side === "w" ? "b" : "w") &&
              !isAttacked(position, rank * 8 + 3, side === "w" ? "b" : "w")) add(from, rank * 8 + 2, { castle: "Q" });
        }
      } else {
        const dirs = type === "b" ? [[1,1],[1,-1],[-1,1],[-1,-1]]
          : type === "r" ? [[1,0],[-1,0],[0,1],[0,-1]]
          : [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx, dy] of dirs) {
          let nx = x + dx, ny = y + dy;
          while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
            const to = nx + ny * 8;
            if (color(board[to]) === side) break;
            add(from, to);
            if (board[to]) break;
            nx += dx; ny += dy;
          }
        }
      }
    }
    return moves;
  }
  function apply(position, move) {
    const next = {
      board: position.board.slice(), turn: position.turn === "w" ? "b" : "w",
      castling: { ...position.castling }, ep: move.doublePawn ? (move.from + move.to) / 2 : -1
    };
    const piece = next.board[move.from];
    if (move.enPassant) next.board[move.to + (position.turn === "w" ? -8 : 8)] = null;
    next.board[move.to] = move.promotion ? (position.turn === "w" ? "Q" : "q") : piece;
    next.board[move.from] = null;
    if (move.castle) {
      const rank = position.turn === "w" ? 0 : 7;
      const rookFrom = rank * 8 + (move.castle === "K" ? 7 : 0);
      const rookTo = rank * 8 + (move.castle === "K" ? 5 : 3);
      next.board[rookTo] = next.board[rookFrom]; next.board[rookFrom] = null;
    }
    if (piece.toLowerCase() === "k") {
      next.castling[position.turn === "w" ? "K" : "k"] = false;
      next.castling[position.turn === "w" ? "Q" : "q"] = false;
    }
    for (const [square, key] of [[0,"Q"],[7,"K"],[56,"q"],[63,"k"]]) {
      if (move.from === square || move.to === square) next.castling[key] = false;
    }
    return next;
  }
  function legalMoves(position) {
    return pseudoMoves(position).filter(move => !inCheck(apply(position, move), position.turn));
  }
  function evaluate(position, perspective) {
    let score = 0;
    for (let square = 0; square < 64; square++) {
      const piece = position.board[square];
      if (!piece) continue;
      const side = color(piece), type = piece.toLowerCase(), [x, y] = xy(square);
      const advance = side === "w" ? y : 7 - y;
      const center = 7 - (Math.abs(3.5 - x) + Math.abs(3.5 - y));
      let value = VALUE[type];
      if (type === "p") {
        value += advance * 7;
        if (x === 3 || x === 4) value += y >= 2 && y <= 5 ? 24 : 12;
        if (y === 3 || y === 4) value += 12;
      }
      if (type === "n" || type === "b") {
        value += center * 4;
        if (y !== (side === "w" ? 0 : 7)) value += 8;
      }
      score += side === perspective ? value : -value;
    }
    return score;
  }
  function search(position, depth, alpha, beta, perspective) {
    const moves = legalMoves(position);
    if (!moves.length) {
      if (!inCheck(position, position.turn)) return 0;
      return position.turn === perspective ? -100000 : 100000;
    }
    if (depth === 0) return evaluate(position, perspective);

    const maximizing = position.turn === perspective;
    let bestScore = maximizing ? -Infinity : Infinity;
    for (const move of moves) {
      const score = search(apply(position, move), depth - 1, alpha, beta, perspective);
      if (maximizing) {
        bestScore = Math.max(bestScore, score);
        alpha = Math.max(alpha, bestScore);
      } else {
        bestScore = Math.min(bestScore, score);
        beta = Math.min(beta, bestScore);
      }
      if (beta <= alpha) break;
    }
    return bestScore;
  }
  function chooseMove(position, side) {
    const moves = legalMoves(position);
    if (!moves.length) return null;
    let best = null, bestScore = -Infinity;
    let alpha = -Infinity;
    for (const move of moves) {
      const score = search(apply(position, move), 2, alpha, Infinity, side);
      if (score > bestScore) { bestScore = score; best = move; }
      alpha = Math.max(alpha, bestScore);
    }
    return best;
  }
  function describeMove(move) {
    const piece = game.board[move.from];
    const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
    const from = squareName(move.from), to = squareName(move.to);
    const sameFile = move.from % 8 === move.to % 8;
    const ranksMoved = Math.abs(Math.floor(move.from / 8) - Math.floor(move.to / 8));
    const direction = piece && piece.toLowerCase() === "p" && sameFile
      ? ` (${ranksMoved} ${ranksMoved === 1 ? "square" : "squares"} forward)`
      : "";
    return `Move your ${names[piece.toLowerCase()]} from ${from} to ${to}${direction}${move.promotion ? " and promote to a queen" : ""}`;
  }
  function renderBoard() {
    boardEl.replaceChildren();
    const destinations = game.selected < 0
      ? []
      : legalMoves(clonePosition()).filter(move => move.from === game.selected).map(move => move.to);
    for (let rank = 7; rank >= 0; rank--) {
      for (let file = 0; file < 8; file++) {
        const square = file + rank * 8, button = document.createElement("button");
        button.className = `square ${(rank + file) % 2 ? "dark" : "light"}`;
        button.setAttribute("role", "gridcell");
        button.setAttribute("aria-label", `${squareName(square)}${game.board[square] ? ` ${game.board[square]}` : " empty"}`);
        if (game.selected === square) button.classList.add("selected");
        if (destinations.includes(square)) button.classList.add("legal-target");
        if (game.board[square]) button.textContent = PIECES[game.board[square]];
        if (file === 0) {
          const rankLabel = document.createElement("span"); rankLabel.className = "coord rank";
          rankLabel.textContent = String(rank + 1); button.append(rankLabel);
        }
        if (rank === 0) {
          const fileLabel = document.createElement("span"); fileLabel.className = "coord file";
          fileLabel.textContent = FILES[file]; button.append(fileLabel);
        }
        button.addEventListener("click", () => onSquare(square));
        boardEl.append(button);
      }
    }
    root.querySelector("#turn-label").textContent = `${game.turn === "w" ? "White" : "Black"} to move`;
    root.querySelector("#undo-button").disabled = game.history.length === 0;
  }
  function saveHistory() {
    game.history.push({
      board: game.board.slice(), turn: game.turn, castling: { ...game.castling }, ep: game.ep
    });
  }
  function commitMove(move, nextFingerprint = null) {
    saveHistory();
    const next = apply(clonePosition(), move);
    game.board = next.board;
    game.turn = next.turn;
    game.castling = next.castling;
    game.ep = next.ep;
    game.selected = -1;
    cameraBoard.baseline = nextFingerprint;
    cameraBoard.pendingFingerprint = null;
    detectedMovesEl.replaceChildren();
    cameraBoard.watchObservation = null;
    cameraBoard.watchStableCount = 0;
    if (nextFingerprint) startCameraWatchTimer();
    else stopWatching();
    if (cameraBoard.corners) {
      setCameraStatus(nextFingerprint
        ? "Move confirmed. The camera is ready to check the next move."
        : "Move entered manually on the tracked board. Capture a new camera baseline before watching again.");
    }
    updateCameraControls();
    refreshSuggestion();
  }
  function confirmDetectedMove(move) {
    if (!cameraBoard.pendingFingerprint) {
      setCameraStatus("That camera result has expired. Check the board again.");
      return;
    }
    commitMove(move, cameraBoard.pendingFingerprint);
  }
  function stopCameraWatchTimer() {
    if (cameraBoard.watchTimer !== null) {
      window.clearInterval(cameraBoard.watchTimer);
      cameraBoard.watchTimer = null;
    }
  }
  function stopWatching() {
    cameraBoard.watchRequested = false;
    stopCameraWatchTimer();
    cameraBoard.watchObservation = null;
    cameraBoard.watchStableCount = 0;
  }
  function startCameraWatchTimer() {
    if (!cameraBoard.watchRequested || !cameraBoard.baseline || cameraBoard.pendingFingerprint ||
        cameraBoard.watchTimer !== null) return;
    cameraBoard.watchTimer = window.setInterval(watchCameraFrame, 900);
  }
  function showDetectedMoves(currentFingerprint, changed, candidates) {
    cameraBoard.pendingFingerprint = currentFingerprint;
    stopCameraWatchTimer();
    detectedMovesEl.replaceChildren();
    const changedNames = changed.map(squareName).join(", ");
    game.suggestion = null;
    moveEl.textContent = "Confirm camera move";
    statusEl.textContent = "Choose the move that matches the physical board to update the tracked position.";
    drawCalibrationOverlay();
    setCameraStatus(`Possible move${candidates.length > 1 ? "s" : ""} from changes at ${changedNames}. Confirm the move you saw on the real board.`);
    for (const candidate of candidates) {
      const button = document.createElement("button");
      button.className = "primary";
      button.type = "button";
      button.textContent = `Confirm ${describeMove(candidate.move)}`;
      button.addEventListener("click", () => confirmDetectedMove(candidate.move));
      detectedMovesEl.append(button);
    }
    const ignoreButton = document.createElement("button");
    ignoreButton.type = "button";
    ignoreButton.textContent = "Ignore result";
    ignoreButton.addEventListener("click", () => {
      cameraBoard.pendingFingerprint = null;
      detectedMovesEl.replaceChildren();
      cameraBoard.watchObservation = null;
      cameraBoard.watchStableCount = 0;
      setCameraStatus(cameraBoard.watchRequested
        ? "Result ignored. The camera will keep watching from the last confirmed position."
        : "Result ignored. Use Check for move or start Watch for moves when ready.");
      startCameraWatchTimer();
      updateCameraControls();
    });
    detectedMovesEl.append(ignoreButton);
    updateCameraControls();
  }
  function evaluateCameraFingerprint(currentFingerprint, requireStable) {
    const changed = findChangedSquares(cameraBoard.baseline, currentFingerprint);
    if (changed.length === 0 || changed.length > 4) {
      cameraBoard.watchObservation = null;
      cameraBoard.watchStableCount = 0;
      if (!requireStable) {
        setCameraStatus(changed.length === 0
          ? "No clear board changes found. Make sure the move is complete, hands are clear, and the camera has not moved."
          : `Changes on ${changed.length} squares. Wait for hands to leave the board, keep the camera still, then check again.`);
      } else {
        setCameraStatus(changed.length === 0
          ? "No changed squares detected yet. Make a move, then keep hands out of the camera view."
          : `Changes on ${changed.length} squares. Clear hands and hold the camera steady.`);
      }
      return;
    }
    const position = clonePosition();
    const candidates = matchChangedSquares(changed, legalMoves(position), position);
    if (candidates.length === 0) {
      cameraBoard.watchObservation = null;
      cameraBoard.watchStableCount = 0;
      if (!requireStable) {
        const names = changed.map(squareName).join(", ");
        setCameraStatus(`Changed squares: ${names}. No legal move matches the tracked position. Correct the position or recalibrate, then try again.`);
      } else {
        const names = changed.map(squareName).join(", ");
        game.suggestion = null;
        moveEl.textContent = "Camera move not matched";
        statusEl.textContent = "The camera changes do not match a legal move from the tracked position. Correct the position or recalibrate.";
        drawCalibrationOverlay();
        setCameraStatus(`Changes at ${names} do not match a legal move from the tracked position. Correct the position or recalibrate, then capture a new baseline.`);
      }
      return;
    }
    if (!requireStable) {
      showDetectedMoves(currentFingerprint, changed, candidates);
      return;
    }
    const signature = `${changed.join(",")}|${candidates.map(candidate =>
      `${candidate.move.from}-${candidate.move.to}-${candidate.move.castle || ""}-${candidate.move.enPassant ? 1 : 0}`
    ).join(",")}`;
    if (signature === cameraBoard.watchObservation) {
      cameraBoard.watchStableCount++;
    } else {
      cameraBoard.watchObservation = signature;
      cameraBoard.watchStableCount = 1;
    }
    if (cameraBoard.watchStableCount >= 2) {
      if (candidates.length === 1) {
        const move = candidates[0].move;
        const description = describeMove(move);
        commitMove(move, currentFingerprint);
        setCameraStatus(`Camera tracked ${description}. The game position is updated; it will check for the next move.`);
      } else {
        showDetectedMoves(currentFingerprint, changed, candidates);
      }
    } else {
      const description = candidates.length === 1
        ? describeMove(candidates[0].move)
        : `${candidates.length} possible moves`;
      setCameraStatus(`${description} detected. Hold the camera steady briefly...`);
    }
  }
  function checkCameraForMove() {
    detectMoveButton.disabled = true;
    cameraBoard.pendingFingerprint = null;
    detectedMovesEl.replaceChildren();
    try {
      evaluateCameraFingerprint(captureCameraFingerprint(), false);
    } catch (error) {
      setCameraStatus(`Could not check the camera: ${error.message}`);
    } finally {
      updateCameraControls();
      startCameraWatchTimer();
    }
  }
  function watchCameraFrame() {
    if (!cameraBoard.watchRequested || !cameraBoard.baseline || cameraBoard.pendingFingerprint) return;
    try {
      evaluateCameraFingerprint(captureCameraFingerprint(), true);
    } catch (error) {
      stopWatching();
      setCameraStatus(`Camera watch stopped: ${error.message}`);
      updateCameraControls();
    }
  }
  function onCalibrationPointerDown(event) {
    if (!cameraBoard.calibrating) return;
    event.preventDefault();
    const point = displayToSource(event.clientX, event.clientY);
    if (!point) {
      setCameraStatus("Tap inside the visible camera image, on a board corner.");
      return;
    }
    cameraBoard.calibrationPoints.push(point);
    const cornerNames = ["top-left (a8)", "top-right (h8)", "bottom-right (h1)", "bottom-left (a1)"];
    if (cameraBoard.calibrationPoints.length === 4) {
      cameraBoard.corners = cameraBoard.calibrationPoints.slice();
      cameraBoard.calibrating = false;
      cameraBoard.baseline = null;
      overlayCanvas.classList.remove("calibrating");
      setCameraStatus("Corners set. Capture the current board position. If the outline is off the board, tap Calibrate board and try again.");
    } else {
      const next = cornerNames[cameraBoard.calibrationPoints.length];
      setCameraStatus(`Now tap the ${next} corner.`);
    }
    drawCalibrationOverlay();
    updateCameraControls();
  }
  function capturePosition() {
    try {
      cameraBoard.baseline = captureCameraFingerprint();
      cameraBoard.pendingFingerprint = null;
      cameraBoard.watchObservation = null;
      cameraBoard.watchStableCount = 0;
      detectedMovesEl.replaceChildren();
      setCameraStatus("Camera baseline captured. The physical board must match the tracked position; piece identities are not recognized. Watch for moves to track legal moves automatically.");
      startCameraWatchTimer();
    } catch (error) {
      setCameraStatus(`Could not capture the position: ${error.message}`);
    }
    updateCameraControls();
  }
  function refreshSuggestion() {
    game.suggestion = null;
    if (game.turn !== game.player) {
      moveEl.textContent = "Opponent to move";
      statusEl.textContent = "Watch for moves will track the opponent's move. Use Check for move for a one-time scan.";
      renderBoard();
      drawCalibrationOverlay();
      return;
    }
    const position = clonePosition(), move = chooseMove(position, game.player);
    if (!move) {
      moveEl.textContent = "No legal moves";
      statusEl.textContent = inCheck(position, game.player) ? "Checkmate." : "Stalemate.";
    } else {
      game.suggestion = move;
      moveEl.textContent = describeMove(move);
      statusEl.textContent = "The camera view marks the suggested source square green and destination square yellow after calibration.";
    }
    renderBoard();
    drawCalibrationOverlay();
  }
  async function suggestFromCamera() {
    const suggestButton = root.querySelector("#suggest-button");
    if (!game.camera || !cameraBoard.corners || !cameraBoard.baseline) {
      refreshSuggestion();
      setCameraStatus(!game.camera
        ? "Start the camera, calibrate the board, and capture a baseline before scanning."
        : !cameraBoard.corners
          ? "Calibrate the board before scanning the camera."
          : "Capture a new camera baseline before scanning.");
      return;
    }
    if (cameraBoard.pendingFingerprint) {
      setCameraStatus("Confirm or ignore the detected camera move before scanning again.");
      return;
    }

    const previousHistoryLength = game.history.length;
    suggestButton.disabled = true;
    suggestButton.textContent = "Scanning camera...";
    stopCameraWatchTimer();
    cameraBoard.watchObservation = null;
    cameraBoard.watchStableCount = 0;
    try {
      for (let sample = 0; sample < 3; sample++) {
        evaluateCameraFingerprint(captureCameraFingerprint(), true);
        if (game.history.length !== previousHistoryLength || cameraBoard.pendingFingerprint) break;
        if (sample < 2) await new Promise(resolve => window.setTimeout(resolve, 400));
      }
    } catch (error) {
      setCameraStatus(`Could not scan the camera: ${error.message}`);
    } finally {
      suggestButton.disabled = false;
      suggestButton.textContent = "Suggest move";
      startCameraWatchTimer();
    }
  }
  function onSquare(square) {
    const piece = game.board[square];
    if (game.selected >= 0) {
      const move = legalMoves(clonePosition()).find(m => m.from === game.selected && m.to === square);
      if (move) {
        commitMove(move);
        return;
      }
    }
    game.selected = piece && color(piece) === game.turn ? square : -1;
    renderBoard();
  }
  root.querySelector("#suggest-button").addEventListener("click", async () => {
    await suggestFromCamera();
    root.querySelector("#video-box").scrollIntoView({ behavior: "auto", block: "center" });
  });
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    pendingInstallPrompt = event;
    root.querySelector("#install-button").textContent = "Install app";
  });
  root.querySelector("#install-button").addEventListener("click", async () => {
    if (!window.isSecureContext) {
      statusEl.textContent = "Install and camera need a secure HTTPS website. Publish this app to an HTTPS host, then open it in your phone's browser.";
      return;
    }
    if (!pendingInstallPrompt) {
      const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
      statusEl.textContent = isIOS
        ? "In Safari, tap Share, then Add to Home Screen."
        : "If Install is not offered, use your browser menu and choose Install app or Add to Home Screen.";
      return;
    }
    try {
      await pendingInstallPrompt.prompt();
      await pendingInstallPrompt.userChoice;
      pendingInstallPrompt = null;
    } catch (error) {
      statusEl.textContent = `Install prompt failed: ${error.message}`;
    }
  });
  window.addEventListener("appinstalled", () => {
    pendingInstallPrompt = null;
    root.querySelector("#install-button").textContent = "Installed";
  });
  root.querySelector("#player-side").addEventListener("change", event => {
    game.player = event.target.value; refreshSuggestion();
  });
  overlayCanvas.addEventListener("pointerdown", onCalibrationPointerDown);
  window.addEventListener("resize", drawCalibrationOverlay);
  calibrateButton.addEventListener("click", () => {
    stopWatching();
    cameraBoard.corners = null;
    cameraBoard.calibrationPoints = [];
    cameraBoard.calibrating = true;
    cameraBoard.baseline = null;
    cameraBoard.pendingFingerprint = null;
    detectedMovesEl.replaceChildren();
    overlayCanvas.hidden = false;
    overlayCanvas.classList.add("calibrating");
    setCameraStatus("Tap the board corners clockwise: top-left (a8), top-right (h8), bottom-right (h1), then bottom-left (a1). Keep White at the bottom of the screen.");
    drawCalibrationOverlay();
    updateCameraControls();
  });
  capturePositionButton.addEventListener("click", capturePosition);
  detectMoveButton.addEventListener("click", checkCameraForMove);
  watchButton.addEventListener("click", () => {
    if (cameraBoard.watchRequested) {
      stopWatching();
      setCameraStatus("Camera watching paused. Tap Watch for moves to resume.");
    } else {
      cameraBoard.watchRequested = true;
      cameraBoard.watchObservation = null;
      cameraBoard.watchStableCount = 0;
      startCameraWatchTimer();
      setCameraStatus("Watching for board changes. Stable, unambiguous legal moves are applied automatically; ambiguous moves need confirmation.");
    }
    updateCameraControls();
  });
  root.querySelector("#undo-button").addEventListener("click", () => {
    const previous = game.history.pop();
    if (!previous) return;
    Object.assign(game, previous);
    game.selected = -1;
    stopWatching();
    cameraBoard.baseline = null;
    cameraBoard.pendingFingerprint = null;
    setCameraStatus("Move undone in the tracked position. Capture a new camera baseline before watching again.");
    updateCameraControls();
    refreshSuggestion();
  });
  root.querySelector("#reset-button").addEventListener("click", () => {
    game.board = initialBoard(); game.turn = "w"; game.castling = { K: true, Q: true, k: true, q: true };
    game.ep = -1; game.selected = -1; game.suggestion = null; game.history = [];
    stopWatching();
    cameraBoard.baseline = null;
    cameraBoard.pendingFingerprint = null;
    setCameraStatus("Board reset. Capture a new camera baseline before watching for moves.");
    updateCameraControls();
    refreshSuggestion();
  });
  root.querySelector("#camera-button").addEventListener("click", async event => {
    const button = event.currentTarget;
    if (game.camera) {
      game.camera.getTracks().forEach(track => track.stop());
      game.camera = null;
      stopWatching();
      videoEl.srcObject = null;
      videoEl.hidden = true;
      overlayCanvas.hidden = true;
      overlayCanvas.classList.remove("calibrating");
      cameraBoard.corners = null;
      cameraBoard.calibrationPoints = [];
      cameraBoard.calibrating = false;
      cameraBoard.baseline = null;
      cameraBoard.pendingFingerprint = null;
      detectedMovesEl.replaceChildren();
      button.textContent = "Start camera";
      setCameraStatus("");
      updateCameraControls();
      return;
    }
    setCameraStatus("");
    let stream;
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("This browser does not support camera access. Open the HTTPS app in Safari.");
      }
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      videoEl.srcObject = stream;
      videoEl.hidden = false;
      await videoEl.play();
      game.camera = stream;
      button.textContent = "Stop camera";
      overlayCanvas.hidden = false;
      drawCalibrationOverlay();
      updateCameraControls();
    } catch (error) {
      if (stream) stream.getTracks().forEach(track => track.stop());
      videoEl.srcObject = null;
      videoEl.hidden = true;
      setCameraStatus(`Camera unavailable: ${error.message}`);
    }
  });
  window.addEventListener("pagehide", () => {
    stopWatching();
    if (game.camera) game.camera.getTracks().forEach(track => track.stop());
  });
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./service-worker.js").catch(error => {
      statusEl.textContent = `Offline setup failed: ${error.message}`;
    });
  }
  refreshSuggestion();
})();
