/* Persists the desk in localStorage. Sample data and anything you add stay on this browser. */
(function (root) {
  const KEY = "loadlens.desk.v1";

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.version !== 1 || !Array.isArray(data.leads) || !data.settings) return null;
      return data;
    } catch (err) {
      return null;
    }
  }

  function save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  function reset() {
    const fresh = root.LoadLensSeed.create(new Date());
    save(fresh);
    return fresh;
  }

  root.LoadLensStore = { KEY: KEY, load: load, save: save, reset: reset };
})(typeof globalThis !== "undefined" ? globalThis : this);
