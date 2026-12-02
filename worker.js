
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({
        status: "online",
        lichessTokenConfigured: Boolean(env.LICHESS_TOKEN)
      });
    }

    return Response.json(
      { error: "Endpoint não encontrado" },
      { status: 404 }
    );
  }
};
