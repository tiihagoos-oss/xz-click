
const API = "https://xz-api.tiihagoos.workers.dev";

const game = new Chess();
const board = document.getElementById("board");
const status = document.getElementById("gameStatus");

let selected = null;
let legalTargets = [];
let username = "";
let playerColor = null;
let gameId = null;
let seeking = false;
let serverMoves = "";
let seekController = null;
let gameController = null;

const pieces = {
  wk: "♔", wq: "♕", wr: "♖",
  wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜",
  bb: "♝", bn: "♞", bp: "♟"
};

function updateConnection(name) {
  username = name;

  const btn = document.getElementById("connectBtn");
  const connection = document.getElementById("connectionStatus");
  const myName = document.getElementById("myName");
  const dot = document.querySelector(".connection-dot");

  if (btn) btn.textContent = "CONECTADO";
  if (connection) connection.textContent = "Conectado: " + name;
  if (myName) myName.textContent = name;
  if (dot) dot.style.background = "#83bb7c";
}

async function initializeLichess() {
  try {
    status.textContent = "Conectando ao Lichess...";

    const response = await fetch(API + "/api/account");

    if (!response.ok) {
      throw new Error(
        "Falha ao conectar ao Lichess: " + response.status
      );
    }

    const account = await response.json();

    updateConnection(account.username);

    status.textContent = "Conectado! Clique em JOGAR AGORA.";

  } catch (error) {
    console.error(error);
    status.textContent = "Erro de conexão: " + error.message;
  }
}

function renderBoard() {
  board.innerHTML = "";

  const position = game.board();
  const flipped = playerColor === "b";

  for (let displayRow = 0; displayRow < 8; displayRow++) {
    for (let displayCol = 0; displayCol < 8; displayCol++) {

      const rowIndex = flipped ? 7 - displayRow : displayRow;
      const colIndex = flipped ? 7 - displayCol : displayCol;

      const piece = position[rowIndex][colIndex];
      const squareName = "abcdefgh"[colIndex] + (8 - rowIndex);

      const square = document.createElement("div");

      square.className =
        "square " +
        ((rowIndex + colIndex) % 2 === 0 ? "light" : "dark");

      if (selected === squareName) {
        square.classList.add("selected");
      }

      if (legalTargets.includes(squareName)) {
        square.classList.add("possible");
      }

      if (piece) {
        const span = document.createElement("span");

        span.textContent = pieces[piece.color + piece.type];

        span.className =
          piece.color === "w" ? "piece-white" : "piece-black";

        square.appendChild(span);
      }

      square.addEventListener("click", () => {
        handleSquareClick(squareName);
      });

      board.appendChild(square);
    }
  }

  updateStatus();
}

function updateStatus() {
  if (game.in_checkmate()) {
    status.textContent = "Xeque-mate! Fim da partida.";
  } else if (game.in_draw()) {
    status.textContent = "Empate!";
  } else if (game.in_check()) {
    status.textContent = "Xeque!";
  } else if (!gameId) {
    status.textContent = seeking
      ? "Procurando adversário..."
      : "Aguardando partida.";
  } else if (game.turn() === playerColor) {
    status.textContent = "Sua vez de jogar!";
  } else {
    status.textContent = "Vez do adversário...";
  }
}

function handleSquareClick(square) {
  if (!gameId || game.game_over()) return;

  if (game.turn() !== playerColor) return;

  if (selected) {
    const move = game.move({
      from: selected,
      to: square,
      promotion: "q"
    });

    if (move) {
      selected = null;
      legalTargets = [];

      renderBoard();
      sendMove(move);
      return;
    }
  }

  const piece = game.get(square);

  if (piece && piece.color === playerColor) {
    selected = square;

    legalTargets = game.moves({
      square,
      verbose: true
    }).map(move => move.to);

  } else {
    selected = null;
    legalTargets = [];
  }

  renderBoard();
}

function uciMove(move) {
  return move.from + move.to + (move.promotion || "");
}

async function sendMove(move) {
  try {
    const response = await fetch(
      `${API}/api/game/${gameId}/move/${uciMove(move)}`,
      { method: "POST" }
    );

    if (!response.ok) {
      throw new Error("Jogada recusada pelo Lichess.");
    }

  } catch (error) {
    console.error(error);
    status.textContent = error.message;
  }
}

async function readStream(response, callback, signal) {
  if (!response.ok || !response.body) {
    throw new Error(
      "Erro na transmissão: " + response.status
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";

  while (true) {
    if (signal?.aborted) break;

    const { done, value } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, {
      stream: true
    });

    const lines = buffer.split("\n");

    buffer = lines.pop();

    for (const line of lines) {
      if (!line.trim()) continue;

      try {
        callback(JSON.parse(line));
      } catch (error) {
        console.error(
          "Evento inválido:",
          line,
          error
        );
      }
    }
  }

  if (buffer.trim()) {
    try {
      callback(JSON.parse(buffer));
    } catch {}
  }
}

function syncGame(moves) {
  if (moves === serverMoves && gameId) return;

  serverMoves = moves;

  game.reset();

  if (moves.trim()) {
    for (const uci of moves.trim().split(/\s+/)) {
      const move = {
        from: uci.substring(0, 2),
        to: uci.substring(2, 4),
        promotion: uci.substring(4, 5) || "q"
      };

      const result = game.move(move);

      if (!result) {
        console.error(
          "Movimento inválido recebido:",
          uci
        );
        break;
      }
    }
  }

  selected = null;
  legalTargets = [];

  renderBoard();
}

async function startGame(id, color) {
  gameId = id;
  playerColor = color;
  seeking = false;
  serverMoves = "";

  if (seekController) {
    seekController.abort();
    seekController = null;
  }

  status.textContent =
    "Partida encontrada! Preparando tabuleiro...";

  if (gameController) {
    gameController.abort();
  }

  gameController = new AbortController();

  try {
    const response = await fetch(
      `${API}/api/game/stream/${gameId}`,
      { signal: gameController.signal }
    );

    await readStream(response, event => {

      if (event.type === "gameFull") {
        const state = event.state || {};

        const white =
          event.white?.id || event.white?.name || "";

        const black =
          event.black?.id || event.black?.name || "";

        if (
          white.toLowerCase() === username.toLowerCase()
        ) {
          playerColor = "w";
        } else if (
          black.toLowerCase() === username.toLowerCase()
        ) {
          playerColor = "b";
        }

        if (
          event.initialFen &&
          event.initialFen !== "startpos"
        ) {
          game.load(event.initialFen);
        } else {
          game.reset();
        }

        serverMoves = "";

        if (state.moves) {
          syncGame(state.moves);
        } else {
          renderBoard();
        }
      }

      if (event.type === "gameState") {
        syncGame(event.moves || "");

        if (
          event.status &&
          event.status !== "started"
        ) {
          status.textContent =
            "Partida finalizada: " + event.status;
        }
      }

      if (event.type === "opponentGone") {
        status.textContent =
          "Seu adversário desconectou.";
      }

    }, gameController.signal);

  } catch (error) {
    if (error.name !== "AbortError") {
      console.error(error);

      status.textContent =
        "Erro na transmissão da partida.";
    }
  }
}

async function findOpponent() {
  if (seeking || gameId) return;

  if (!username) {
    status.textContent =
      "Conecte-se ao Lichess primeiro.";
    return;
  }

  seeking = true;

  renderBoard();

  const events = new AbortController();
  const seek = new AbortController();

  seekController = seek;

  let found = false;
  let eventTask;

  try {

    // Abrir o canal de eventos antes da busca
    const response = await fetch(
      API + "/api/events",
      { signal: events.signal }
    );

    if (!response.ok) {
      throw new Error(
        "Eventos: HTTP " +
        response.status +
        ": " +
        await response.text()
      );
    }

    // Aguardar o evento de início da partida
    eventTask = readStream(response, event => {

      if (event.type !== "gameStart" || found) {
        return;
      }

      const id = event.game?.id || event.gameId;

      if (!id) return;

      const color =
        event.game?.color === "black"
          ? "b"
          : event.game?.color === "white"
            ? "w"
            : null;

      found = true;

      startGame(id, color);

      events.abort();

    }, events.signal).then(() => {

      if (!found) {
        throw new Error(
          "Canal de eventos encerrado antes de encontrar partida."
        );
      }

    });

    // Criar a busca por adversário
    const seekTask = (async () => {

      if (found) return;

      const r = await fetch(
        API + "/api/seek",
        {
          method: "POST",
          signal: seek.signal
        }
      );

      if (!r.ok) {
        throw new Error(
          "Busca: HTTP " +
          r.status +
          ": " +
          await r.text()
        );
      }

      if (!r.body) {
        throw new Error("Busca sem transmissão.");
      }

      const reader = r.body.getReader();

      try {
        while (!(await reader.read()).done) {}
      } finally {
        reader.releaseLock();
      }

      if (!found) {
        await eventTask;
      }

    })();

    await Promise.race([
      eventTask,
      seekTask
    ]);

  } catch (error) {

    if (!found && error.name !== "AbortError") {
      console.error(error);
      status.textContent = error.message;
    }

  } finally {

    events.abort();
    seek.abort();

    if (seekController === seek) {
      seekController = null;
    }

    seeking = false;
  }
}

// Botões do sistema
const connectBtn =
  document.getElementById("connectBtn");

if (connectBtn) {
  connectBtn.addEventListener(
    "click",
    initializeLichess
  );
}

document.getElementById("playBtn").addEventListener(
  "click",
  findOpponent
);

// Inicialização
initializeLichess();
renderBoard();
