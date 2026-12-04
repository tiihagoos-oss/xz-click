
const CONFIG = {
  APP_NAME: "CHESS.",

  // Configurações visuais
  THEME: {
    background: "#171916",
    panel: "#20231f",
    boardLight: "#DDEBD9",
    boardDark: "#A9C9A4",
    gold: "#C9AD72"
  },

  // Configurações da partida
  GAME: {
    time: 10,
    increment: 0,
    rated: false,
    color: "random"
  },

  // API Lichess
  LICHESS: {
    baseURL: "https://lichess.org",
    authorizeURL: "https://lichess.org/oauth",

    clientId: "chess-xz-click",
    redirectURI: "https://xz-click.tiihagoos.workers.dev/",
    scope: "board:play",

    seekEndpoint: "/api/board/seek",
    accountEndpoint: "/api/account",
    eventEndpoint: "/api/stream/event",
    moveEndpoint: "/api/board/game/",

    scopes: ["board:play"]
  }
};

window.CONFIG = CONFIG;
