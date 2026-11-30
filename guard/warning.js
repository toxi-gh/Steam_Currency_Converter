(async () => {
  "use strict";

  const targets = Object.freeze(["https://steamcommunity.com/", "https://store.steampowered.com/"]);
  const params = new URLSearchParams(location.search);
  let address = null;
  try {
    const url = new URL(params.get("url"));
    if (/^https?:$/.test(url.protocol)) address = url;
  } catch {
    address = null;
  }
  const target = targets.includes(params.get("target")) ? params.get("target") : targets[1];
  const {settings, guardSeen} = await chrome.storage.local.get(["settings", "guardSeen"]).catch(() => ({}));
  const language = SteamFX.normalizeSettings(settings).language;
  const translate = (key, values) => SteamFXI18n.translate(language, key, values);
  const host = address?.hostname || "";
  const text = SteamFXGuardUI.dialogText(translate, {reason: params.get("reason"), host, brand: params.get("brand"), mode: "open", seen: address ? guardSeen?.[host] || 0 : 0});

  async function open(type) {
    await chrome.runtime.sendMessage({type, url: address.href}).catch(() => null);
    location.replace(address.href);
  }

  document.documentElement.lang = language;
  document.title = translate("warningTab");
  const root = document.getElementById("guard").attachShadow({mode: "open"});
  const style = document.createElement("style");
  style.textContent = SteamFXGuardUI.style;
  const {box, focus} = SteamFXGuardUI.dialog(text, {
    host,
    path: address ? `${address.pathname === "/" ? "" : address.pathname}${address.search}` : "",
    leave: () => location.replace(target),
    proceed: () => open("GUARD_PASS"),
    trust: () => open("GUARD_TRUST")
  });
  if (!address) box.querySelector(".link").hidden = true;
  root.append(style, box);
  document.getElementById("note").textContent = translate("warningSettings");
  document.getElementById("note").hidden = false;
  focus();
})();
