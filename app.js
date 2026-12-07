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

  const root = document.createElement("main");
  root.id = "chess-coach";
  document.body.replaceChildren(root);
  document.documentElement.style.cssText = "min-height:100%;background:#101512";
  document.body.style.cssText = "margin:0;min-height:100vh;background:#101512;color:#f2f4ef;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
  root.innerHTML = `
    <style>
      #chess-coach{--panel:#1a211d;--muted:#9ba79e;--accent:#b7ed76;max-width:1120px;margin:auto;padding:24px;box-sizing:border-box}
      #chess-coach *{box-sizing:border-box}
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
      #chess-coach .square.from{box-shadow:inset 0 0 0 5px #b7ed76;z-index:1}
      #chess-coach .square.to:after{content:"";position:absolute;width:24%;height:24%;border-radius:50%;background:#b7ed76aa}
      #chess-coach .square.legal-target:after{content:"";position:absolute;width:18%;height:18%;border-radius:50%;background:#18231666}
      #chess-coach .coord{position:absolute;font:600 10px/1 system-ui;opacity:.72}
      #chess-coach .file{right:4px;bottom:3px}
      #chess-coach .rank{left:4px;top:3px}
      #chess-coach .board-note{color:var(--muted);font-size:12px;margin:12px 2px 0}
      #chess-coach .video-box{position:relative;aspect-ratio:4/3;background:#0d110f;border-radius:12px;overflow:hidden;margin:12px 0}
      #chess-coach video{width:100%;height:100%;object-fit:cover}
      #chess-coach .video-empty{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;color:var(--muted);font-size:14px}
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
        <div class="board-wrap"><div class="board" id="board" role="grid" aria-label="Chess board"></div></div>
        <p class="board-note">Tap a piece, then its destination. Enter your opponent's move here to update the position.</p>
      </section>
      <aside class="panel">
        <h2 class="section-title">Camera view</h2>
        <div class="video-box">
          <video id="video" autoplay muted playsinline hidden></video>
          <div class="video-empty" id="video-empty">Camera preview only<br>Keep the full board in view</div>
        </div>
        <div class="controls">
          <button class="primary" id="camera-button">Start camera</button>
          <button id="undo-button">Undo</button>
          <button id="reset-button">Reset board</button>
        </div>
        <div class="suggestion">
          <div class="section-title">Your suggested move</div>
          <div class="move" id="move-label">Waiting for position</div>
          <div class="status" id="status"></div>
        </div>
        <div class="controls">
          <label for="player-side">You play</label>
          <select id="player-side"><option value="w">White</option><option value="b">Black</option></select>
          <button class="primary" id="suggest-button">Suggest move</button>
        </div>
        <p class="small">This prototype keeps the board in sync through taps; it does not yet recognize pieces or moves from the camera. Suggestions use a lightweight local heuristic, not a tournament-strength engine.</p>
      </aside>
    </div>`;

  const boardEl = root.querySelector("#board");
  const statusEl = root.querySelector("#status");
  const moveEl = root.querySelector("#move-label");
  let pendingInstallPrompt = null;

  function color(piece) { return piece && (piece === piece.toUpperCase() ? "w" : "b"); }
  function xy(square) { return [square % 8, Math.floor(square / 8)]; }
  function squareName(square) { const [x, y] = xy(square); return FILES[x] + (y + 1); }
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
      if (type === "p") value += advance * 7;
      if (type === "n" || type === "b") value += center * 4;
      score += side === perspective ? value : -value;
    }
    return score;
  }
  function chooseMove(position, side) {
    const moves = legalMoves(position);
    if (!moves.length) return null;
    let best = null, bestScore = -Infinity;
    for (const move of moves) {
      const next = apply(position, move);
      const score = evaluate(next, side) + (position.board[move.to] ? 12 : 0);
      if (score > bestScore) { bestScore = score; best = move; }
    }
    return best;
  }
  function describeMove(move) {
    return `${squareName(move.from)} \u2192 ${squareName(move.to)}${move.promotion ? "=Q" : ""}`;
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
        if (game.suggestion && game.suggestion.from === square) button.classList.add("from");
        if (game.suggestion && game.suggestion.to === square) button.classList.add("to");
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
  function refreshSuggestion() {
    game.suggestion = null;
    if (game.turn !== game.player) {
      moveEl.textContent = "Opponent to move";
      statusEl.textContent = "Enter the opponent's move on the board when it is complete.";
      renderBoard();
      return;
    }
    const position = clonePosition(), move = chooseMove(position, game.player);
    if (!move) {
      moveEl.textContent = "No legal moves";
      statusEl.textContent = inCheck(position, game.player) ? "Checkmate." : "Stalemate.";
    } else {
      game.suggestion = move;
      moveEl.textContent = describeMove(move);
      statusEl.textContent = "Highlighted on the board. Tap the suggested piece and destination to play it.";
    }
    renderBoard();
  }
  function onSquare(square) {
    const piece = game.board[square];
    if (game.selected >= 0) {
      const move = legalMoves(clonePosition()).find(m => m.from === game.selected && m.to === square);
      if (move) {
        saveHistory();
        const next = apply(clonePosition(), move);
        game.board = next.board; game.turn = next.turn; game.castling = next.castling; game.ep = next.ep;
        game.selected = -1; refreshSuggestion(); return;
      }
    }
    game.selected = piece && color(piece) === game.turn ? square : -1;
    renderBoard();
  }
  root.querySelector("#suggest-button").addEventListener("click", refreshSuggestion);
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
  root.querySelector("#undo-button").addEventListener("click", () => {
    const previous = game.history.pop();
    if (!previous) return;
    Object.assign(game, previous);
    game.selected = -1; refreshSuggestion();
  });
  root.querySelector("#reset-button").addEventListener("click", () => {
    game.board = initialBoard(); game.turn = "w"; game.castling = { K: true, Q: true, k: true, q: true };
    game.ep = -1; game.selected = -1; game.suggestion = null; game.history = [];
    refreshSuggestion();
  });
  root.querySelector("#camera-button").addEventListener("click", async event => {
    const button = event.currentTarget;
    if (game.camera) {
      game.camera.getTracks().forEach(track => track.stop());
      game.camera = null;
      root.querySelector("#video").srcObject = null;
      root.querySelector("#video").hidden = true;
      root.querySelector("#video-empty").hidden = false;
      button.textContent = "Start camera";
      return;
    }
    try {
      game.camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      const video = root.querySelector("#video");
      video.srcObject = game.camera; video.hidden = false;
      root.querySelector("#video-empty").hidden = true;
      button.textContent = "Stop camera";
    } catch (error) {
      statusEl.textContent = `Camera unavailable: ${error.message}`;
    }
  });
  window.addEventListener("pagehide", () => {
    if (game.camera) game.camera.getTracks().forEach(track => track.stop());
  });
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("./service-worker.js").catch(error => {
      statusEl.textContent = `Offline setup failed: ${error.message}`;
    });
  }
  refreshSuggestion();
})();
