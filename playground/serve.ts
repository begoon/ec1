const files = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/style.css", "style.css"],
  ["/app.js", "app.js"],
  ["/worker.js", "worker.js"],
]);

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: process.env.PORT ?? 4173,
  fetch(request) {
    const path = files.get(new URL(request.url).pathname);
    if (!path) return new Response("Not found", { status: 404 });
    return new Response(Bun.file(new URL(`../docs/${path}`, import.meta.url)), {
      headers: { "Cache-Control": "no-store" },
    });
  },
});

console.log(`EC-1 Playground running at ${server.url}`);
