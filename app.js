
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

document.getElementById("connectBtn").addEventListener("click", () => {
  window.open(
    "https://lichess.org/signup",
    "_blank",
    "noopener"
  );
});

document.getElementById("playBtn").addEventListener("click", () => {
  status.textContent =
    "Primeiro conecte sua conta Lichess. A integração de partidas será ativada na próxima etapa.";
});

renderBoard();
