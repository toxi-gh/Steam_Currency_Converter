(() => {
  "use strict";

  const sites = Object.freeze({steamcommunity: "steamcommunity.com", steampowered: "store.steampowered.com", valvesoftware: "valvesoftware.com"});
  const reasons = Object.freeze({lookalike: "warningLookalike", letters: "warningLetters", password: "warningPassword", window: "warningWindow", clone: "warningClone", download: "warningDownload"});

  const style = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .backdrop { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; overflow-y: auto; padding: 24px 16px; background: #05080ecc; -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
    .dialog { width: min(540px, 100%); padding: 32px 32px 28px; border: 1px solid #ffffff12; border-top: 3px solid #ff6b5e; border-radius: 16px; background: #131c2b; box-shadow: 0 30px 80px #0009; color: #eaf2fc; font: 15px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; text-align: left; }
    .mark { display: block; width: 44px; height: 44px; margin-bottom: 14px; }
    .mark path { fill: #ff6b5e1f; stroke: #ff6b5e; stroke-width: 2.4; stroke-linejoin: round; }
    .mark .sign { fill: none; stroke-width: 3.4; stroke-linecap: round; }
    h1 { margin: 0 0 10px; color: #eaf2fc; font-size: 26px; line-height: 1.2; font-weight: 700; letter-spacing: -.3px; }
    h2 { margin: 22px 0 4px; color: #eaf2fc; font-size: 15px; font-weight: 650; }
    p { margin: 0; color: #c3cfdf; font-size: 15px; }
    .official { margin-top: 10px; color: #8798b1; font-size: 13.5px; }
    .address { display: flex; margin-top: 18px; padding: 11px 14px; overflow: hidden; border: 1px solid #ff6b5e47; border-radius: 10px; background: #ff6b5e0d; font: 14px/1.4 ui-monospace, "SF Mono", Consolas, monospace; white-space: nowrap; }
    .host { flex-shrink: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; color: #ffb3ab; font-weight: 700; }
    .path { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: #9d8a92; }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; margin-top: 26px; }
    button { margin: 0; font: inherit; cursor: pointer; }
    .leave { min-height: 44px; padding: 10px 20px; border: 0; border-radius: 10px; background: #e9f1fb; color: #0c111d; font-size: 15px; font-weight: 650; }
    .leave:hover { background: #fff; }
    .link { padding: 6px 2px; border: 0; background: none; color: #8798b1; font-size: 13.5px; text-decoration: underline; text-underline-offset: 3px; }
    .link:hover { color: #eaf2fc; }
    .trust { display: block; margin-top: 8px; }
    button:focus-visible { outline: 2px solid #ff6b5e; outline-offset: 3px; }
    .badge { position: fixed; top: 16px; right: 16px; z-index: 2147483647; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 10px; width: min(330px, calc(100vw - 32px)); padding: 12px 10px 12px 14px; border: 1px solid #ff6b5e59; border-radius: 12px; background: #131c2bf2; box-shadow: 0 12px 32px #0008; color: #eaf2fc; font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; text-align: left; }
    .badge .mark { width: 22px; height: 22px; margin: 1px 0 0; }
    .badge strong { display: block; font-size: 13px; font-weight: 650; }
    .badge p { margin-top: 2px; color: #aab8cb; font-size: 12.5px; }
    .badge .link { margin-top: 4px; padding: 2px 0; font-size: 12.5px; }
    .close { width: 26px; height: 26px; padding: 0; border: 0; border-radius: 7px; background: none; color: #8798b1; font-size: 18px; line-height: 1; }
    .close:hover { background: #ffffff12; color: #eaf2fc; }
    @media (max-width: 520px) {
      .dialog { padding: 24px 20px 22px; }
      h1 { font-size: 22px; }
      .leave { width: 100%; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .dialog { animation: rise .32s cubic-bezier(.2, .8, .2, 1); }
      .badge { animation: slide .28s cubic-bezier(.2, .8, .2, 1); }
      @keyframes rise { from { opacity: 0; transform: translateY(10px) scale(.985); } }
      @keyframes slide { from { opacity: 0; transform: translateY(-8px); } }
    }
  `;

  function node(tag, className = "", text = "") {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function mark() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "mark");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.setAttribute("aria-hidden", "true");
    for (const [path, className] of [["M24 4 7 10.5v12.2C7 33.6 14.2 41.6 24 44c9.8-2.4 17-10.4 17-21.3V10.5L24 4Z", ""], ["M24 15v12m0 6.5v.5", "sign"]]) {
      const element = document.createElementNS("http://www.w3.org/2000/svg", "path");
      element.setAttribute("d", path);
      if (className) element.setAttribute("class", className);
      svg.append(element);
    }
    return svg;
  }

  function dialogText(translate, {reason, host, brand, mode, seen}) {
    const download = reason === "download";
    return {
      title: translate(download ? "downloadTitle" : "warningTitle"),
      text: translate(download ? "downloadText" : "warningText", {host}),
      whyTitle: translate("warningWhy"),
      why: translate(reasons[reason] || reasons.password, {site: sites[brand] || sites.steamcommunity}),
      official: translate("warningOfficial"),
      leave: translate(download ? "downloadLeave" : "warningLeave"),
      proceed: translate(mode === "open" ? "warningProceed" : "warningStay"),
      trust: seen > 0 ? translate("warningTrust") : ""
    };
  }

  function badgeText(translate) {
    return {title: translate("warningTitle"), text: translate("badgeText"), undo: translate("badgeUndo"), close: translate("badgeClose")};
  }

  function dialog(text, {host, path, leave, proceed, trust}) {
    const box = node("section", "dialog");
    box.setAttribute("role", "alertdialog");
    box.setAttribute("aria-modal", "true");
    const title = node("h1", "", text.title);
    title.id = "guard-title";
    box.setAttribute("aria-labelledby", title.id);
    const address = node("p", "address");
    address.append(node("span", "host", host), node("span", "path", path));
    address.hidden = !host;
    const leaveButton = node("button", "leave", text.leave);
    const proceedButton = node("button", "link", text.proceed);
    leaveButton.type = proceedButton.type = "button";
    leaveButton.addEventListener("click", leave);
    proceedButton.addEventListener("click", proceed);
    const actions = node("div", "actions");
    actions.append(leaveButton, proceedButton);
    box.append(mark(), title, node("p", "", text.text), address, node("h2", "", text.whyTitle), node("p", "", text.why), node("p", "official", text.official), actions);
    if (text.trust) {
      const trustButton = node("button", "link trust", text.trust);
      trustButton.type = "button";
      trustButton.addEventListener("click", trust);
      box.append(trustButton);
    }
    box.addEventListener("keydown", event => {
      if (event.key !== "Tab") return;
      const buttons = [...box.querySelectorAll("button")];
      const index = buttons.indexOf(box.getRootNode().activeElement);
      const next = buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length];
      event.preventDefault();
      next.focus();
    });
    return {box, focus: () => leaveButton.focus()};
  }

  function badge(text, {close, undo}) {
    const box = node("aside", "badge");
    box.setAttribute("role", "status");
    const copy = node("div");
    const undoButton = node("button", "link", text.undo);
    undoButton.type = "button";
    undoButton.addEventListener("click", undo);
    copy.append(node("strong", "", text.title), node("p", "", text.text), undoButton);
    const closeButton = node("button", "close", "×");
    closeButton.type = "button";
    closeButton.title = text.close;
    closeButton.setAttribute("aria-label", text.close);
    closeButton.addEventListener("click", close);
    box.append(mark(), copy, closeButton);
    return box;
  }

  globalThis.SteamFXGuardUI = Object.freeze({style, dialogText, badgeText, dialog, badge});
})();
