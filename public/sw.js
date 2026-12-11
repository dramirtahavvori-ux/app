// NephroRounds: makes the site installable. Nothing is cached, so every
// visit always gets the latest version of the app.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>NephroRounds</title>' +
    '<body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;background:#eef5f3;color:#14211f;text-align:center">' +
    '<div><h2>You are offline</h2><p>NephroRounds needs an internet connection.</p><button onclick="location.reload()" style="padding:10px 18px;border-radius:8px;border:0;background:#0f766e;color:#fff;font-size:15px">Try again</button></div></body>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  )));
});
