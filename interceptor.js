(() => {
  "use strict";
  const MESSAGE_TYPE = "yummy-random-filter-settings";
  const EXTENSION_STATE_MESSAGE = "yummy-random-filter-extension-state";
  const FILTER_KEYS = ["min_rating", "max_rating", "min_rating_counters", "max_rating_counters", "from_year", "to_year", "ep_from", "ep_to", "genres", "exclude_genres", "status", "types", "translates", "exclude_list"];
  let settings = { enabled: true, minRating: "", maxRating: "", minRatingCounters: 20, maxRatingCounters: "", fromYear: "", toYear: "", epFrom: "", epTo: "", genres: [], excludeGenres: [], statuses: [], types: [], translates: [], excludedLists: [] };
  let extensionEnabled = false;

  window.addEventListener("message", (event) => {
    if (event.source === window && event.data?.type === MESSAGE_TYPE) settings = { ...settings, ...event.data.settings };
    if (event.source === window && event.data?.type === EXTENSION_STATE_MESSAGE) extensionEnabled = Boolean(event.data.enabled);
  });
  const setValue = (params, name, value) => { if (value !== "" && value !== null && value !== undefined) params.set(name, String(value)); };
  const setArray = (params, name, values) => Array.isArray(values) && values.filter(Boolean).forEach((value) => params.append(name, value));

  function modifyUrl(input) {
    try {
      if (!extensionEnabled) return input;
      const url = new URL(input, location.href);
      if (url.hostname !== location.hostname || url.pathname !== "/api/anime") return input;
      if (url.searchParams.get("sort") !== "random") return input;
      FILTER_KEYS.forEach((key) => url.searchParams.delete(key));
      setValue(url.searchParams, "min_rating", settings.minRating);
      setValue(url.searchParams, "max_rating", settings.maxRating);
      setValue(url.searchParams, "min_rating_counters", settings.minRatingCounters);
      setValue(url.searchParams, "max_rating_counters", settings.maxRatingCounters);
      setValue(url.searchParams, "from_year", settings.fromYear);
      setValue(url.searchParams, "to_year", settings.toYear);
      setValue(url.searchParams, "ep_from", settings.epFrom);
      setValue(url.searchParams, "ep_to", settings.epTo);
      setArray(url.searchParams, "genres", settings.genres);
      setArray(url.searchParams, "exclude_genres", settings.excludeGenres);
      setArray(url.searchParams, "status", settings.statuses);
      setArray(url.searchParams, "types", settings.types);
      setArray(url.searchParams, "translates", settings.translates);
      const excludedLists = new Set(settings.excludedLists || []);
      if (settings.excludeWatched) excludedLists.add("watched");
      setArray(url.searchParams, "exclude_list", [...excludedLists]);
      console.log("[Yummy Random Filter] Modified:", url.href);
      return url.href;
    } catch (_) { return input; }
  }

  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    let modifiedInput = input;
    if (input instanceof Request) { const modifiedUrl = modifyUrl(input.url); if (modifiedUrl !== input.url) modifiedInput = new Request(modifiedUrl, input); }
    else if (typeof input === "string" || input instanceof URL) modifiedInput = modifyUrl(input.toString());
    return originalFetch.call(this, modifiedInput, init);
  };
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...args) { return originalOpen.call(this, method, modifyUrl(url), ...args); };
})();
