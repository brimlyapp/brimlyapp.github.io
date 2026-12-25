// Brimly service worker: lets the app open with no signal.
// - The app page and config: the saved copy opens at once and a newer one is fetched behind it for next time. Tapping "Update" (?v=) goes to the network.
// - Libraries, fonts and icons: saved copy first (they never change at the same address).
// - Your data (Supabase) and food search are never cached here; the app keeps its own offline copy and queue.
const CACHE = "brimly-v5";
const SHELL = ["./", "./index.html", "./config.js", "./manifest.webmanifest", "./icon.svg?v=3", "./icon-180.png?v=3", "./icon-192.png?v=3", "./favicon-32.png?v=3",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: "reload" }))))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== "brimly-prefs").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const networkFirst = async (req) => {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req, { cache: "no-store" });
    if (res.ok) c.put(req.mode === "navigate" ? "./index.html" : new URL(req.url).pathname, res.clone());
    return res;
  } catch {
    return (await c.match(req.mode === "navigate" ? "./index.html" : req, { ignoreSearch: true })) || (await c.match("./index.html")) || Response.error();
  }
};
const savedFirst = async (e, req, key) => {
  const c = await caches.open(CACHE), hit = await c.match(key);
  if (!hit) return networkFirst(req);
  e.waitUntil(fetch(new Request(key, { cache: "no-cache" })).then((r) => r.ok && c.put(key, r)).catch(() => {}));
  return hit;
};
const cacheFirst = async (req) => {
  const c = await caches.open(CACHE), hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") c.put(req, res.clone());
  return res;
};

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (url.hostname.endsWith("supabase.co") || url.hostname.includes("openfoodfacts")) return; // data: handled by the app
  if (url.searchParams.has("check")) return; // the app's "is there a newer version?" check must hit the network
  const own = url.origin === location.origin;
  const page = own && /\/(index\.html)?$/.test(url.pathname), conf = own && url.pathname.endsWith("/config.js");
  if (req.mode === "navigate" && !page) return; // any other page or file opened directly: straight from the site
  if (page || conf) return e.respondWith(url.searchParams.has("v") ? networkFirst(req) : savedFirst(e, req, conf ? "./config.js" : "./index.html"));
  if (own || /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(url.hostname)) return e.respondWith(cacheFirst(req));
});

// Supplement reminders (web push), in Brimlet's voice unless he's turned off in Menu. The server sends the time of day as the title and the
// supplements as the body. iPhones always show the app icon, so the words have to carry him; Android and computers show his picture too.
const brimSays = (t, b) => { const what = /^\d+ supplements/.test(b) ? b.replace(" to take", "") : b;
  return t === "This morning" ? ["Good morning, it’s Brimlet", `Time for ${what}.`] : t === "With lunch" ? ["Brimlet here", `Time for ${what}, with lunch.`] : t === "With dinner" ? ["Brimlet here", `Time for ${what}, with dinner.`]
    : t === "Before bed" ? ["Brimlet, before bed", `Still open: ${what}. Then sleep well.`] : ["Brimlet here", b.replace("your reminders", "my reminders")]; };
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(caches.open("brimly-prefs").then((c) => c.match("/brimlet-off")).catch(() => null).then((off) => {
    const his = d.tag === "supps" && !off, [title, body] = his ? brimSays(d.title || "", d.body || "") : [d.title || "Brimly", d.body || ""];
    return self.registration.showNotification(title, { body, tag: d.tag || "brimly", icon: his ? (d.title === "Before bed" ? "./brimlet-bed.png?v=4" : "./brimlet-hi.png?v=2") : "./icon-192.png?v=3", badge: "./icon-192.png?v=3", data: { url: d.url || "./" } });
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.postMessage({ open: "supps" }); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
