
const SITE = "https://xz-click.tiihagoos.workers.dev";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    const cors = {
      "Access-Control-Allow-Origin": SITE,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store"
    };

    const json = (data, status = 200) =>
      Response.json(data, { status, headers: cors });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    if (origin && origin !== SITE) {
      return json({ error: "Origem não permitida" }, 403);
    }

    if (!env.LICHESS_TOKEN) {
      return json({ error: "Token não configurado" }, 500);
    }

    const headers = {
      Authorization: `Bearer ${env.LICHESS_TOKEN}`,
      Accept: "application/x-ndjson"
    };

    // Conta
    if (url.pathname === "/api/account") {
      const r = await fetch("https://lichess.org/api/account", {
        headers
      });
      return new Response(r.body, {
        status: r.status,
        headers: { ...cors, "Content-Type": "application/json" }
      });
    }

    // Eventos de partidas
    if (url.pathname === "/api/events") {
      const r = await fetch("https://lichess.org/api/stream/event", {
        headers
      });
      return new Response(r.body, {
        status: r.status,
        headers: { ...cors, "Content-Type": "application/x-ndjson" }
      });
    }

    // Procurar adversário 10+0
    if (url.pathname === "/api/seek" && request.method === "POST") {
      const body = new URLSearchParams({
        rated: "false",
        time: "10",
        increment: "0",
        variant: "standard",
        color: "random"
      });


if (url.pathname === "/api/seek" && request.method === "POST") {
  const body = new URLSearchParams({
    rated: "false",
    time: "10",
    increment: "0",
    variant: "standard",
    color: "random"
  });

  const r = await fetch("https://lichess.org/api/board/seek", {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });

  const details = await r.text();

  return json({
    lichessStatus: r.status,
    lichessResponse: details.slice(0, 1500)
  }, 200);
}


      return new Response(r.body, {
        status: r.status,
        headers: { ...cors, "Content-Type": "application/x-ndjson" }
      });
    }

    // Estado da partida
    const stream = url.pathname.match(
      /^\/api\/game\/stream\/([a-zA-Z0-9]+)$/
    );

    if (stream) {
      const r = await fetch(
        `https://lichess.org/api/board/game/stream/${stream[1]}`,
        { headers }
      );

      return new Response(r.body, {
        status: r.status,
        headers: { ...cors, "Content-Type": "application/x-ndjson" }
      });
    }

    // Enviar jogada
    const move = url.pathname.match(
      /^\/api\/game\/([a-zA-Z0-9]+)\/move\/([a-h][1-8][a-h][1-8][qrbn]?)$/
    );

    if (move && request.method === "POST") {
      const r = await fetch(
        `https://lichess.org/api/board/game/${move[1]}/move/${move[2]}`,
        {
          method: "POST",
          headers
        }
      );

      return json({ success: r.ok }, r.status === 200 ? 200 : r.status);
    }

    return json({ error: "Endpoint não encontrado" }, 404);
  }
};
