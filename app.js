
const game = new Chess();

const board = document.getElementById("board");
const status = document.getElementById("gameStatus");

let selected = null;
let legalTargets = [];

const pieces = {
  wk: "♔", wq: "♕", wr: "♖",
  wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜",
  bb: "♝", bn: "♞", bp: "♟"
};

function renderBoard() {
  board.innerHTML = "";

  const position = game.board();

  position.forEach((row, rowIndex) => {
    row.forEach((piece, colIndex) => {
      const square = document.createElement("div");
      const file = "abcdefgh"[colIndex];
      const rank = 8 - rowIndex;
      const squareName = file + rank;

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
        const symbol = pieces[piece.color + piece.type];
        const span = document.createElement("span");

        span.textContent = symbol;
        span.className =
          piece.color === "w" ? "piece-white" : "piece-black";

        square.appendChild(span);
      }

      square.addEventListener("click", () => {
        handleSquareClick(squareName);
      });

      board.appendChild(square);
    });
  });

  updateStatus();
}

function handleSquareClick(square) {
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
      return;
    }
  }

  const piece = game.get(square);

  if (piece && piece.color === game.turn()) {
    selected = square;

    legalTargets = game.moves({
      square: square,
      verbose: true
    }).map(move => move.to);

  } else {
    selected = null;
    legalTargets = [];
  }

  renderBoard();
}

function updateStatus() {
  if (game.in_checkmate()) {
    status.textContent = "Xeque-mate! Fim da partida.";
  } else if (game.in_draw()) {
    status.textContent = "Empate!";
  } else if (game.in_check()) {
    status.textContent = "Xeque!";
  } else {
    status.textContent =
      game.turn() === "w" ? "Vez das brancas." : "Vez das pretas.";
  }
}


// ======================================
// AUTENTICAÇÃO LICHESS - OAuth 2.0 PKCE
// ======================================

const LICHESS = CONFIG.LICHESS;

const TOKEN_KEY = "chess_lichess_token";
const VERIFIER_KEY = "chess_pkce_verifier";
const STATE_KEY = "chess_oauth_state";

function randomString(length = 64) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);

  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

async function createChallenge(verifier) {
  const data = new TextEncoder().encode(verifier);

  const hash = await crypto.subtle.digest("SHA-256", data);

  return btoa(
    String.fromCharCode(...new Uint8Array(hash))
  )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

// Atualiza a interface
function updateConnection(username) {
  document.getElementById("connectBtn").textContent =
    "CONECTADO";

  document.getElementById("connectionStatus").textContent =
    "Conectado: " + username;

  document.getElementById("myName").textContent = username;

  document.querySelector(".connection-dot").style.background =
    "#83bb7c";
}

// Inicia autorização
async function connectLichess() {
  try {
    const verifier = randomString(64);
    const challenge = await createChallenge(verifier);
    const state = randomString(32);

    sessionStorage.setItem(VERIFIER_KEY, verifier);
    sessionStorage.setItem(STATE_KEY, state);

    const params = new URLSearchParams({
      response_type: "code",
      client_id: LICHESS.clientId,
      redirect_uri: LICHESS.redirectURI,
      scope: LICHESS.scope,
      code_challenge_method: "S256",
      code_challenge: challenge,
      state: state
    });

    window.location.href =
      LICHESS.authorizeURL + "?" + params.toString();

  } catch (error) {
    console.error(error);
    alert("Erro ao iniciar conexão com Lichess.");
  }
}

// Troca código por token
async function exchangeCode(code) {
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  const savedState = sessionStorage.getItem(STATE_KEY);

  const params = new URLSearchParams(location.search);
  const returnedState = params.get("state");

  if (!verifier || !savedState || returnedState !== savedState) {
    throw new Error("Falha de segurança OAuth: estado inválido.");
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: code,
    code_verifier: verifier,
    redirect_uri: LICHESS.redirectURI,
    client_id: LICHESS.clientId
  });

  const response = await fetch(
    LICHESS.baseURL + "/api/token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: body.toString()
    }
  );

  if (!response.ok) {
    throw new Error("Não foi possível obter o token Lichess.");
  }

  const data = await response.json();

  localStorage.setItem(TOKEN_KEY, data.access_token);

  sessionStorage.removeItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);

  // Remove o código da URL
  history.replaceState({}, document.title, location.pathname);

  return data.access_token;
}

// Consulta conta autenticada
async function verifyLichess(token) {
  const response = await fetch(
    LICHESS.baseURL + "/api/account",
    {
      headers: {
        Authorization: "Bearer " + token
      }
    }
  );

  if (!response.ok) {
    throw new Error("Token inválido ou expirado.");
  }

  const account = await response.json();

  updateConnection(account.username);

  return account;
}

// Verifica conexão ao abrir o site
async function initializeLichess() {
  try {
    const params = new URLSearchParams(location.search);

    const code = params.get("code");
    const oauthError = params.get("error");

    if (oauthError) {
      throw new Error("Autorização recusada pelo Lichess: " + oauthError);
    }

    let token = localStorage.getItem(TOKEN_KEY);

    if (code) {
      token = await exchangeCode(code);
    }

    if (token) {
      await verifyLichess(token);
    }

  } catch (error) {
    console.error("Lichess:", error);

    localStorage.removeItem(TOKEN_KEY);

    document.getElementById("connectionStatus").textContent =
      error.message;
  }
}

// Botão conectar
document.getElementById("connectBtn").addEventListener(
  "click",
  connectLichess
);

// Botão jogar
document.getElementById("playBtn").addEventListener("click", () => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (!token) {
    alert("Primeiro conecte sua conta Lichess.");
    return;
  }

  status.textContent =
    "Conta conectada! Próxima etapa: encontrar adversário.";
});

// Inicialização
initializeLichess();
renderBoard();
