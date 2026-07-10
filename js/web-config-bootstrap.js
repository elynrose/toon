/**
 * Loads www/web-config.json (if present) and applies storyApiBase + authMode before page scripts run.
 */
(function () {
  const api = window.QanvazStoryApi;

  function applyWebConfig(cfg) {
    if (!cfg || typeof cfg !== "object") return;
    window.__QANVAZ_WEB_CONFIG = cfg;
    if (cfg.storyApiBase && api?.persistStoryApiRoot) {
      api.persistStoryApiRoot(cfg.storyApiBase);
    } else if (api?.hydrateStoryApiBaseInput) {
      api.hydrateStoryApiBaseInput();
    }
    if (cfg.authMode === "off") {
      document.documentElement.dataset.qanvazAuthMode = "off";
    }
  }

  fetch(new URL("web-config.json", document.baseURI || window.location.href).href, {
    cache: "no-store"
  })
    .then(r => (r.ok ? r.json() : null))
    .then(cfg => {
      applyWebConfig(cfg);
    })
    .catch(() => {
      if (api?.hydrateStoryApiBaseInput) api.hydrateStoryApiBaseInput();
    });
})();
