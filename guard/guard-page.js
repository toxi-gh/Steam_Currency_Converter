(() => {
  "use strict";

  const host = location.hostname.toLowerCase();
  if (!/^https?:$/.test(location.protocol) || SteamFXGuard.isOfficial(host) || !host.includes(".") || /^[\d.]+$|^\[|\.(local|localhost|test)$/.test(host)) return;
  const top = window === window.top;
  const address = SteamFXGuard.inspect(location.href);
  const fields = "input[type=password], iframe, input[maxlength], input[autocomplete=one-time-code]";
  const started = Date.now();
  let done = false;
  let timer = 0;
  let scans = 0;
  let last = 0;
  let observer = null;
  let shown = null;
  let overflow = "";

  function report(reason) {
    done = true;
    clearTimeout(timer);
    observer?.disconnect();
    chrome.runtime.sendMessage({type: "GUARD_HIT", reason}).catch(() => {});
  }

  function relevant() {
    if (document.querySelector(fields)) return true;
    const heading = [document.title, document.querySelector("meta[property='og:title']")?.content || "", ...[...document.querySelectorAll("h1")].slice(0, 3).map(element => element.textContent)].join(" ");
    return /steam|стим/i.test(heading);
  }

  function check() {
    clearTimeout(timer);
    timer = 0;
    last = Date.now();
    if (done || !document.documentElement || !relevant()) return;
    if (++scans > 400) {
      observer?.disconnect();
      return;
    }
    const verdict = SteamFXGuard.scan(document, address?.level === "hint", top);
    if (verdict) report(verdict.reason);
  }

  function schedule() {
    if (done || timer) return;
    const elapsed = Date.now() - started;
    const gap = elapsed < 10000 ? 250 : elapsed < 60000 ? 1000 : 3000;
    timer = setTimeout(check, Math.max(0, last + gap - Date.now()));
  }

  function watch() {
    observer = new MutationObserver(schedule);
    observer.observe(document, {childList: true, subtree: true});
    document.addEventListener("DOMContentLoaded", check, {once: true});
    window.addEventListener("load", check, {once: true});
  }

  function mount(content) {
    shown?.remove();
    const element = document.createElement("steam-currency-lens-guard");
    const root = element.attachShadow({mode: "closed"});
    const style = document.createElement("style");
    style.textContent = SteamFXGuardUI.style;
    root.append(style, content);
    document.documentElement.append(element);
    shown = element;
    return root;
  }

  function unmount() {
    shown?.remove();
    shown = null;
    document.documentElement.style.overflow = overflow;
  }

  function showDialog(message) {
    const backdrop = document.createElement("div");
    backdrop.className = "backdrop";
    const {box, focus} = SteamFXGuardUI.dialog(message.text, {
      host,
      path: `${location.pathname === "/" ? "" : location.pathname}${location.search}`,
      leave: () => location.assign(message.target),
      proceed: () => {
        unmount();
        chrome.runtime.sendMessage({type: "GUARD_PASS"}).catch(() => {});
      },
      trust: () => {
        unmount();
        chrome.runtime.sendMessage({type: "GUARD_TRUST"}).then(showBadge).catch(() => {});
      }
    });
    backdrop.append(box);
    mount(backdrop);
    overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    focus();
  }

  function showBadge(reply) {
    if (!reply?.text) return;
    mount(SteamFXGuardUI.badge(reply.text, {
      close: unmount,
      undo: () => {
        unmount();
        chrome.runtime.sendMessage({type: "GUARD_UNTRUST"}).catch(() => {});
      }
    }));
  }

  if (top) {
    chrome.runtime.onMessage.addListener(message => {
      if (message?.type === "GUARD_SHOW" && message.text && !shown) showDialog(message);
    });
  }

  chrome.storage.local.get(["settings", "guardTrusted"]).then(({settings, guardTrusted}) => {
    if (settings?.phishingGuard === false) return;
    if (top && guardTrusted?.[host]) {
      chrome.runtime.sendMessage({type: "GUARD_BADGE"}).then(showBadge).catch(() => {});
      return;
    }
    if (top && address?.level === "block") {
      report(address.reason);
      return;
    }
    check();
    if (!done) watch();
  }).catch(() => {});
})();
