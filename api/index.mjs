let cachedApp;

export default async function handler(req, res) {
  if (!cachedApp) {
    const mod = await import('./_app.mjs');
    cachedApp = mod.app;
  }
  return cachedApp(req, res);
}

