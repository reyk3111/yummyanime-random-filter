(() => {
  "use strict";
  const KEY = "yummyRandomFilterEnabled";
  const toggle = document.querySelector("#extension-enabled");
  const status = document.querySelector("#status");

  function setStatus(text) { status.textContent = text; }
  function sendState(enabled) {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (!tab?.id) return;
      chrome.tabs.sendMessage(tab.id, { type: "yummy-random-filter-extension-state", enabled }, () => void chrome.runtime.lastError);
    });
  }

  chrome.storage.local.get(KEY, (stored) => {
    const enabled = stored[KEY] ?? true;
    toggle.checked = enabled;
    setStatus(enabled ? "Фильтры активны на поддерживаемых страницах." : "Фильтры отключены.");
    sendState(enabled);
  });

  toggle.addEventListener("change", () => {
    const enabled = toggle.checked;
    chrome.storage.local.set({ [KEY]: enabled }, () => {
      sendState(enabled);
      setStatus(enabled ? "Фильтры включены." : "Фильтры отключены.");
    });
  });
})();
