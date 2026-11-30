(() => {
  "use strict";

  const official = Object.freeze(["steampowered.com", "steamcommunity.com", "steamgames.com", "steamstatic.com", "steamusercontent.com", "steamcontent.com", "steamserver.net", "steamchina.com", "steamdeck.com", "steam-chat.com", "steam.tv", "s.team", "valvesoftware.com", "translate.goog"]);
  const brands = Object.freeze([
    {name: "steamcommunity", stem: "steam", target: "https://steamcommunity.com/"},
    {name: "steampowered", stem: "steam", target: "https://store.steampowered.com/"},
    {name: "valvesoftware", stem: "valve", target: "https://store.steampowered.com/"}
  ]);
  const engines = /(^|\.)(yandex\.(ru|com|by|kz|ua|uz|com\.tr)|ya\.ru|google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com|baidu\.com|ecosia\.org|startpage\.com|qwant\.com|search\.brave\.com|mail\.ru|rambler\.ru|naver\.com|seznam\.cz|sogou\.com|so\.com|ask\.com|aol\.com|yep\.com|you\.com|perplexity\.ai)$/i;
  const platforms = /(^|\.)(youtube\.com|youtu\.be|vk\.com|vk\.ru|vkvideo\.ru|ok\.ru|rutube\.ru|dzen\.ru|reddit\.com|pikabu\.ru|dtf\.ru|habr\.com|x\.com|twitter\.com|facebook\.com|instagram\.com|tiktok\.com|twitch\.tv|discord\.com|github\.com|wikipedia\.org|stackoverflow\.com|t\.me|telegram\.org|4pda\.to|ixbt\.com|livejournal\.com)$/i;
  const queries = Object.freeze(["q", "text", "query", "search", "s", "wd", "p", "k", "keyword", "keywords", "search_query", "searchtext"]);
  const lures = Object.freeze(["login", "logon", "signin", "auth", "verify", "verification", "secure", "security", "guard", "recovery", "openid"]);
  const glyphs = Object.freeze({
    "а": "a", "в": "b", "е": "e", "ё": "e", "к": "k", "м": "m", "н": "h", "о": "o", "р": "p", "с": "c", "т": "t", "у": "y", "х": "x", "ѕ": "s", "і": "i", "ї": "i", "ј": "j", "ԁ": "d", "ӏ": "l", "һ": "h", "ԛ": "q", "ԝ": "w", "ɡ": "g", "ı": "i", "ȷ": "j",
    "α": "a", "β": "b", "ε": "e", "η": "n", "ι": "i", "κ": "k", "ν": "v", "ο": "o", "ρ": "p", "τ": "t", "υ": "u", "χ": "x", "ω": "w",
    "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t"
  });
  const patterns = Object.freeze({
    account: /account\s*name|accountname|имя\s+аккаунта|имени\s+аккаунта|логин\s+(от\s+)?steam|steam[\s-]*логин|nombre\s+de\s+cuenta|nome\s+d[ae]\s+conta|kontoname|nazw\S*\s+konta|nom\s+de\s+compte|hesap\s+ad|ім.я\s+облікового|帐户名|账户名|帳戶名|アカウント名|계정\s*이름/i,
    secret: /пароль\s+(от\s+)?(аккаунта\s+|учётной\s+записи\s+)?steam|steam[\s-]*(password|passwort)|contraseña\s+de\s+steam|senha\s+d[ao]\s+steam|passwort\s+für\s+steam|hasło\s+(do\s+)?steam|mot\s+de\s+passe\s+steam/i,
    guard: /steam\s*guard|аутентификатор\S*\s+steam|steam\s+mobile\s+authenticator/i,
    app: /steam\s+mobile\s+app|приложени\S*\s+steam/i,
    affiliated: /not\s+affiliated\s+with\s+(steam|valve)|не\s+(связан|аффилирован)\S*\s+(со?\s+)?(steam|valve)|steam\s+login\s+information/i,
    signin: /(sign\s*in|log\s*in|login)\s+(to|into)\s+(your\s+)?steam|(войти|вход|войдите)\s+в\s+(аккаунт\s+|учётную\s+запись\s+)?steam/i,
    clone: /newlogindialog|steamaccountname|steampassword|login_btn_signin|twofactorcode_entry|authcode_entry|responsive_page_template/i,
    title: /^steam$|^(steam community|сообщество steam)(\s*::|$)|::\s*(steam community|сообщество steam)$|^welcome to steam$|^добро пожаловать в steam$/i,
    bar: /^(https?:\/\/)?(store\.steampowered\.com|steamcommunity\.com|help\.steampowered\.com|login\.steampowered\.com)(\/\S*)?$/i,
    copyright: /©\s*(\d{4}\s*)?valve\s+corporation/i,
    asset: /(steamstatic\.com|steamcommunity\.com|steampowered\.com)\/(public|steamcommunity\/public|store\/public|shared)\/\S*\.(css|js)(\?|$)/i,
    code: /2fa|two-?factor|guard|otp|authcode/i,
    steam: /steam|стим/i,
    intent: /([сc]качать|загрузить|установить|download|install)\s+(бесплатно\s+|free\s+)?(клиент\s+|программу\s+|приложение\s+|client\s+|the\s+)?(steam|стим)(?![\w-]*\s*(игр|game|ключ|key|аккаунт|account|скин|skin|карт|card|баланс|wallet|кошел|deck|desktop|guard|idle|достиж|achievement|workshop|мастерск|mod|мод))|(steam|стим)\s*[—–:-]?\s*([сc]качать|download)|(steam|стим)\s+(для|for|на)\s+(windows|пк|pc|компьютер|mac|linux|android|ios|ноутбук|телефон)/i,
    verb: /[сc]качать|загрузить|установить|download|install/i,
    file: /\.(exe|msi|zip|rar|7z|dmg|pkg|apk|deb|rpm|appimage|torrent|bin)$/i,
    stores: /(^|\.)(apps\.apple\.com|itunes\.apple\.com|play\.google\.com|flathub\.org|microsoft\.com)$/i
  });

  function adapt(delta, points, first) {
    delta = first ? Math.floor(delta / 700) : delta >> 1;
    delta += Math.floor(delta / points);
    let k = 0;
    while (delta > 455) {
      delta = Math.floor(delta / 35);
      k += 36;
    }
    return k + Math.floor(36 * delta / (delta + 38));
  }

  function decodeLabel(label) {
    if (!label.startsWith("xn--")) return label;
    const input = label.slice(4);
    const split = input.lastIndexOf("-");
    const output = split > 0 ? [...input.slice(0, split)] : [];
    let code = 128;
    let index = 0;
    let bias = 72;
    for (let position = split > 0 ? split + 1 : 0; position < input.length;) {
      const old = index;
      for (let weight = 1, k = 36; ; k += 36) {
        if (position >= input.length) return label;
        const char = input.charCodeAt(position++);
        const digit = char >= 48 && char <= 57 ? char - 22 : char >= 97 && char <= 122 ? char - 97 : char >= 65 && char <= 90 ? char - 65 : 36;
        if (digit >= 36) return label;
        index += digit * weight;
        const threshold = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
        if (digit < threshold) break;
        weight *= 36 - threshold;
      }
      bias = adapt(index - old, output.length + 1, old === 0);
      code += Math.floor(index / (output.length + 1));
      index %= output.length + 1;
      output.splice(index++, 0, String.fromCodePoint(code));
    }
    return output.join("");
  }

  function skeleton(text) {
    return [...text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()].map(char => glyphs[char] ?? char).join("").replace(/rn/g, "m").replace(/vv/g, "w");
  }

  function distance(pattern, text) {
    const rows = [Array(text.length + 1).fill(0)];
    for (let i = 1; i <= pattern.length; i++) {
      const row = [i];
      for (let j = 1; j <= text.length; j++) {
        let value = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + (pattern[i - 1] === text[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && pattern[i - 1] === text[j - 2] && pattern[i - 2] === text[j - 1]) value = Math.min(value, rows[i - 2][j - 2] + 1);
        row.push(value);
      }
      rows.push(row);
    }
    return Math.min(...rows[pattern.length]);
  }

  function isOfficial(host) {
    return official.some(domain => host === domain || host.endsWith(`.${domain}`));
  }

  function inspect(address) {
    let url;
    try {
      url = new URL(address);
    } catch {
      return null;
    }
    if (!/^https?:$/.test(url.protocol)) return null;
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    if (!host.includes(".") || /^[\d.]+$/.test(host) || host.startsWith("[") || isOfficial(host)) return null;
    const labels = host.split(".");
    const joined = skeleton(labels.map(decodeLabel).join("")).replace(/[^a-z0-9]/g, "");
    const steam = brands[0];
    for (const brand of brands) {
      const gap = distance(brand.name, joined);
      if (gap === 0 || gap === 1 && joined.includes(brand.stem.slice(0, 2)) || gap === 2 && joined.includes(brand.stem)) return {host, level: "block", reason: "lookalike", brand: brand.name, target: brand.target};
    }
    if (labels.some(label => label.startsWith("xn--")) && /steam|valve/.test(joined)) return {host, level: "block", reason: "letters", brand: steam.name, target: steam.target};
    if (joined.includes("steam") && lures.some(word => joined.includes(word))) return {host, level: "hint", reason: "address", brand: steam.name, target: steam.target};
    if (/\/openid\/login\/?$/i.test(url.pathname) && /(^|&)openid\.(mode|ns|return_to)=/i.test(url.search.slice(1))) return {host, level: "hint", reason: "address", brand: steam.name, target: steam.target};
    return null;
  }

  function affirmative(text) {
    return text.split(/(?<=[.!?。！？])\s+|\s{2,}|\n/).filter(sentence => !/(^|[^а-яёa-z])(не|ни|никогда|нет|never|not|no|don't|doesn't|won't|nunca|nie|nicht|kein\S*|jamais|pas)(?![а-яёa-z])|ない|しない|不|没有|않|없/i.test(sentence)).join(" ");
  }

  function squeeze(text, limit) {
    return text.slice(0, limit).replace(/\s+/g, " ");
  }

  function details(root) {
    const parts = [];
    for (const element of [root, ...root.querySelectorAll("input, button, img, a, label, svg, [class], [id]")].slice(0, 400)) {
      for (const name of ["id", "name", "class", "placeholder", "aria-label", "alt", "title", "value", "src"]) {
        const value = element.getAttribute?.(name);
        if (value && !(name === "value" && element.type === "password")) parts.push(value.slice(0, 200));
      }
    }
    return parts.join(" ");
  }

  function boxOf(input) {
    const form = input.closest("form, [role=dialog], dialog, [aria-modal=true]");
    if (form && (form.textContent || "").length < 6000) return form;
    let node = input;
    for (let step = 0; step < 6 && node.parentElement && node.parentElement !== node.ownerDocument.body; step++) {
      if ((node.parentElement.textContent || "").length > 2500) break;
      node = node.parentElement;
    }
    return node;
  }

  function popupOf(element) {
    const view = element.ownerDocument.defaultView;
    let node = element.parentElement;
    for (let step = 0; step < 8 && node && node !== node.ownerDocument.body; step++, node = node.parentElement) {
      const position = view.getComputedStyle(node).position;
      if (position !== "fixed" && position !== "absolute") continue;
      const rect = node.getBoundingClientRect();
      if (rect.width >= 200 && rect.height >= 150) return node;
    }
    return null;
  }

  function fakeBar(popup) {
    if (!popup) return false;
    const top = popup.getBoundingClientRect().top;
    const near = element => {
      const rect = element.getBoundingClientRect();
      return rect.height > 0 && rect.top - top < 90;
    };
    for (const field of popup.querySelectorAll("input:not([type]), input[type=text], input[type=url]")) {
      if (patterns.bar.test(field.value.trim()) && near(field)) return true;
    }
    const walker = popup.ownerDocument.createTreeWalker(popup, NodeFilter.SHOW_TEXT);
    for (let count = 0, node = walker.nextNode(); node && count < 400; node = walker.nextNode(), count++) {
      const text = node.nodeValue.trim();
      if (text.length < 13 || text.length > 300 || !patterns.bar.test(text)) continue;
      const parent = node.parentElement;
      if (parent && !parent.closest("a[href]") && near(parent)) return true;
    }
    return false;
  }

  function isListing(host) {
    return platforms.test(host) || engines.test(host);
  }

  function listing(doc) {
    let url;
    try {
      url = new URL(doc.URL);
    } catch {
      return false;
    }
    const host = url.hostname.toLowerCase();
    if (platforms.test(host)) return true;
    const terms = queries.map(name => url.searchParams.get(name)?.trim().toLowerCase()).filter(term => term && term.length > 1);
    if (engines.test(host) && (terms.length || /search/i.test(url.pathname))) return true;
    if (!terms.length) return false;
    const title = doc.title.toLowerCase();
    const boxes = [...doc.querySelectorAll("input:not([type]), input[type=search], input[type=text]")].slice(0, 50).map(input => input.value.trim().toLowerCase());
    return terms.some(term => title.includes(term) && boxes.includes(term));
  }

  function downloads(doc, loaded) {
    const heading = [doc.title, doc.querySelector("meta[property='og:title']")?.content || "", ...[...doc.querySelectorAll("h1")].slice(0, 3).map(element => element.textContent)].join(" \n ");
    const named = patterns.steam.test(heading);
    if (!named) return false;
    const controls = [];
    for (const element of [...doc.querySelectorAll("a, button, [role=button], input[type=submit], input[type=button]")].slice(0, 1500)) {
      const label = squeeze(`${element.textContent || ""} ${element.value || ""} ${element.getAttribute("title") || ""} ${element.getAttribute("aria-label") || ""}`, 300);
      const href = element.tagName === "A" ? element.getAttribute("href") || "" : "";
      let url;
      try {
        url = href ? new URL(href, doc.baseURI) : null;
      } catch {
        url = null;
      }
      const file = Boolean(url && patterns.file.test(decodeURIComponent(url.pathname)));
      if (!patterns.verb.test(label) && !file && !element.hasAttribute("download")) continue;
      const host = url && /^https?:$/.test(url.protocol) ? url.hostname.toLowerCase() : "";
      const kind = !url || !host ? "local" : isOfficial(host) || patterns.stores.test(host) ? "official" : "other";
      controls.push({kind, label, file, steam: patterns.steam.test(label), path: url ? /steam|stm/i.test(`${host}${url.pathname}${url.search}`) : false});
    }
    if (!controls.length) return false;
    if (!patterns.intent.test(heading) && !controls.some(control => patterns.intent.test(control.label))) return false;
    if (controls.some(control => control.kind === "other" && (control.steam || control.path || control.file))) return true;
    return loaded && !controls.some(control => control.kind === "official");
  }

  function scan(doc, hint = false, top = false) {
    const title = patterns.title.test(doc.title.trim());
    const fields = [...doc.querySelectorAll("input[type=password]")].slice(0, 20);
    const codes = [...doc.querySelectorAll("input:not([type]), input[type=text], input[type=tel], input[type=number]")].slice(0, 400).filter(field => field.autocomplete === "one-time-code" || field.maxLength >= 5 && field.maxLength <= 7 || patterns.code.test(`${field.name} ${field.id} ${field.placeholder}`)).slice(0, 20);
    const loaded = doc.readyState !== "loading";
    let body = null;
    const bodyText = () => {
      body ??= doc.body?.textContent || "";
      return body;
    };
    const small = () => loaded && (doc.body?.getElementsByTagName("*").length ?? 0) < 400 && bodyText().length < 4000 && patterns.steam.test(`${doc.title} ${bodyText()}`);
    for (const field of [...fields, ...codes]) {
      const box = boxOf(field);
      const raw = (box.textContent || "").slice(0, 6000);
      const meta = details(box);
      const text = `${squeeze(raw, 6000)} ${meta}`;
      const claims = `${affirmative(raw)} ${meta}`;
      const steamy = patterns.steam.test(text);
      const password = field.type === "password";
      if (patterns.clone.test(meta) && (steamy || patterns.account.test(claims))) return {reason: "password"};
      if (password && fakeBar(popupOf(field))) return {reason: "window"};
      if (steamy) {
        if (patterns.guard.test(claims)) return {reason: "password"};
        if (password && (patterns.secret.test(claims) || patterns.app.test(claims) || patterns.account.test(claims) || patterns.signin.test(claims) || patterns.affiliated.test(text) || title || hint)) return {reason: "password"};
      } else if (password && small() && (patterns.affiliated.test(bodyText()) || patterns.signin.test(affirmative(bodyText())) || patterns.account.test(claims) || title || hint)) {
        return {reason: "password"};
      }
    }
    for (const frame of [...doc.querySelectorAll("iframe")].slice(0, 20)) {
      if (fakeBar(popupOf(frame))) return {reason: "window"};
    }
    if (top && !listing(doc) && downloads(doc, loaded)) return {reason: "download"};
    const assets = [...doc.querySelectorAll("link[href], script[src]")].slice(0, 300).some(element => patterns.asset.test(element.getAttribute("href") || element.getAttribute("src") || ""));
    if (assets || title) {
      const copyright = patterns.copyright.test(bodyText());
      if (assets && (title || copyright) || title && copyright) return {reason: "clone"};
    }
    return null;
  }

  globalThis.SteamFXGuard = Object.freeze({inspect, scan, isOfficial, isListing});
})();
