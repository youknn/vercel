const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false },
  max: 1,
});

function isBrowser(ua) {
  const s = String(ua || "").toLowerCase();
  if (!s) return false;
  const clientMarks = ["v2ray", "clash", "hiddify", "streisand", "shadowrocket", "quantumult", "surge", "nekobox", "sing-box", "sfa", "foxtrot", "okhttp", "axios"];
  for (const m of clientMarks) {
    if (s.includes(m)) return false;
  }
  return s.includes("mozilla") || s.includes("chrome") || s.includes("safari") || s.includes("firefox") || s.includes("edge") || s.includes("opera") || s.includes("edg/");
}

function brandConfig(raw, customName) {
  const cfg = String(raw || "").trim();
  const name = String(customName || "Server").trim();
  if (!cfg) return "";
  const hash = cfg.lastIndexOf("#");
  const base = hash >= 0 ? cfg.slice(0, hash) : cfg;
  return base + "#" + name;
}

function decodeName(name) {
  try {
    return decodeURIComponent(String(name || ""));
  } catch (e) {
    return String(name || "");
  }
}

function extractFlag(name) {
  const text = decodeName(name);
  const m = text.match(/\p{Extended_Pictographic}/u);
  if (m) return m[0];
  const map = {
    DE: "🇩🇪",
    GERMANY: "🇩🇪",
    US: "🇺🇸",
    USA: "🇺🇸",
    NL: "🇳🇱",
    NETHERLANDS: "🇳🇱",
    FI: "🇫🇮",
    FINLAND: "🇫🇮",
    SE: "🇸🇪",
    SWEDEN: "🇸🇪",
    FR: "🇫🇷",
    FRANCE: "🇫🇷",
    GB: "🇬🇧",
    UK: "🇬🇧",
    TR: "🇹🇷",
    TURKEY: "🇹🇷",
    RU: "🇷🇺",
    JP: "🇯🇵",
    JAPAN: "🇯🇵",
    SG: "🇸🇬",
    SINGAPORE: "🇸🇬",
    LV: "🇱🇻",
    LT: "🇱🇹",
    EE: "🇪🇪",
    PL: "🇵🇱",
    CZ: "🇨🇿",
    AT: "🇦🇹",
    CH: "🇨🇭",
    CA: "🇨🇦",
    AU: "🇦🇺",
  };
  const upper = text.toUpperCase();
  const keys = Object.keys(map);
  for (let i = 0; i < keys.length; i++) {
    if (upper.includes(keys[i])) return map[keys[i]];
  }
  return "🌐";
}

function isActive(row) {
  if (!row) return false;
  if (row.status !== "trial" && row.status !== "premium") return false;
  if (!row.subscription_expires) return false;
  return new Date(row.subscription_expires).getTime() > Date.now();
}

function daysLeft(expires) {
  const ms = new Date(expires).getTime() - Date.now();
  if (ms <= 0) return 0;
  return Math.max(1, Math.ceil(ms / 86400000));
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderDenied() {
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Access Denied</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#f8fafc;background:radial-gradient(1200px 600px at 20% -10%,#7c3aed55,transparent),radial-gradient(900px 500px at 100% 0%,#db277755,transparent),#07060d}
.card{width:min(920px,92vw);padding:36px;border-radius:28px;background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.08);box-shadow:0 30px 80px #000a, inset 0 1px 0 #ffffff14}
h1{margin:0 0 10px;font-size:32px;background:linear-gradient(90deg,#e879f9,#a78bfa,#38bdf8);-webkit-background-clip:text;color:transparent}
p{margin:0;color:#cbd5e1;line-height:1.6}
</style>
</head>
<body><div class="card"><h1>Доступ закрыт</h1><p>Подписка или триал неактивны. Открой бота и активируй Trial либо купи Premium.</p></div></body></html>`;
}

function renderCabinet(user, servers) {
  const left = daysLeft(user.subscription_expires);
  const kind = user.status === "trial" ? "Trial" : "Premium";
  let cards = "";
  for (let i = 0; i < servers.length; i++) {
    const s = servers[i];
    const name = decodeName(s.custom_name);
    const flag = extractFlag(s.custom_name);
    const cfg = brandConfig(s.raw_config, s.custom_name);
    cards += `<div class="server"><div class="top"><div class="flag">${flag}</div><div><div class="name">${escapeHtml(name)}</div><div class="meta">Node #${s.id}</div></div></div><div class="cfg">${escapeHtml(cfg)}</div></div>`;
  }
  if (!cards) {
    cards = `<div class="server"><div class="name">Пул серверов пока пуст</div></div>`;
  }
  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>VPN Cabinet</title>
<style>
:root{--bg:#07060d;--text:#f8fafc;--muted:#94a3b8;--line:rgba(255,255,255,.08)}
*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--text);background:radial-gradient(1000px 500px at 10% -10%,#7c3aed66,transparent 60%),radial-gradient(900px 500px at 90% 0%,#db277766,transparent 55%),radial-gradient(700px 400px at 50% 100%,#06b6d433,transparent 50%),var(--bg)}
.wrap{width:min(1100px,94vw);margin:0 auto;padding:40px 0 64px}
.hero{position:relative;overflow:hidden;padding:34px;border-radius:32px;background:linear-gradient(135deg,rgba(167,139,250,.16),rgba(244,114,182,.10) 45%,rgba(34,211,238,.08));border:1px solid var(--line);box-shadow:0 40px 100px #0008, inset 0 1px 0 #ffffff1a}
.hero:before{content:"";position:absolute;inset:-2px;background:conic-gradient(from 180deg at 50% 50%,#a78bfa33,#f472b633,#22d3ee22,#a78bfa33);filter:blur(28px);opacity:.55;z-index:0}
.hero>*{position:relative;z-index:1}
.badge{display:inline-flex;gap:8px;align-items:center;padding:8px 12px;border-radius:999px;background:#ffffff10;border:1px solid #ffffff14;color:#e2e8f0;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
.dot{width:8px;height:8px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#fff,#34d399 40%,#059669);box-shadow:0 0 18px #34d399aa}
h1{margin:16px 0 8px;font-size:clamp(30px,5vw,48px);line-height:1.05;background:linear-gradient(90deg,#fff,#e9d5ff 40%,#fbcfe8 70%,#a5f3fc);-webkit-background-clip:text;color:transparent}
.sub{margin:0;color:var(--muted);font-size:16px;line-height:1.6;max-width:70ch}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:24px}
.stat{padding:18px;border-radius:22px;background:#0b0a14cc;border:1px solid var(--line)}
.stat b{display:block;font-size:28px;margin-top:6px}
.stat span{color:var(--muted);font-size:13px}
.section{margin-top:28px}
.section h2{margin:0 0 14px;font-size:18px;color:#e2e8f0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.server{padding:18px;border-radius:24px;background:linear-gradient(180deg,#12101ccc,#0c0b14ee);border:1px solid var(--line);box-shadow:0 18px 40px #0006}
.top{display:flex;gap:12px;align-items:center;margin-bottom:12px}
.flag{width:46px;height:46px;border-radius:16px;display:grid;place-items:center;font-size:24px;background:linear-gradient(135deg,#a78bfa33,#f472b622);border:1px solid #ffffff12}
.name{font-weight:700;font-size:16px}
.meta{color:var(--muted);font-size:12px;margin-top:2px}
.cfg{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;line-height:1.5;color:#cbd5e1;background:#0006;border:1px solid #ffffff0d;border-radius:14px;padding:12px;word-break:break-all;max-height:120px;overflow:auto}
.note{margin-top:18px;color:var(--muted);font-size:13px;line-height:1.6}
@media (max-width:720px){.stats{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="wrap">
  <div class="hero">
    <div class="badge"><span class="dot"></span> Private Access</div>
    <h1>Личный кабинет</h1>
    <p class="sub">Тёмный неоновый доступ к твоему VPN-пулу. Используй эту же ссылку как subscription URL в клиенте — браузер покажет кабинет, VPN-клиент получит список серверов.</p>
    <div class="stats">
      <div class="stat"><span>План</span><b>${escapeHtml(kind)}</b></div>
      <div class="stat"><span>Дней осталось</span><b>${left}</b></div>
      <div class="stat"><span>Серверов</span><b>${servers.length}</b></div>
    </div>
  </div>
  <div class="section">
    <h2>Серверы</h2>
    <div class="grid">${cards}</div>
    <p class="note">Добавь URL этой страницы в Hiddify, v2rayNG, Streisand или другой клиент с поддержкой subscription. Имена нод уже брендированы.</p>
  </div>
</div>
</body>
</html>`;
}

module.exports = async function handler(req, res) {
  try {
    let token = req.query && req.query.sub_token;
    if (Array.isArray(token)) token = token[0];
    if (!token && req.url) {
      const pathOnly = String(req.url).split("?")[0];
      const parts = pathOnly.split("/").filter(Boolean);
      token = parts[parts.length - 1];
    }
    if (!token) {
      res.statusCode = 400;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("missing token");
      return;
    }

    const userRes = await pool.query(
      "select telegram_id, status, trial_used, subscription_expires, sub_token from users where sub_token = $1 limit 1",
      [token]
    );
    const user = userRes.rows[0];
    if (!isActive(user)) {
      if (isBrowser(req.headers["user-agent"])) {
        res.statusCode = 403;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(renderDenied());
        return;
      }
      res.statusCode = 403;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("subscription inactive");
      return;
    }

    const serversRes = await pool.query(
      "select id, raw_config, custom_name from server_pool order by id asc"
    );
    const servers = serversRes.rows;
    const lines = [];
    for (let i = 0; i < servers.length; i++) {
      const line = brandConfig(servers[i].raw_config, servers[i].custom_name);
      if (line) lines.push(line);
    }

    if (isBrowser(req.headers["user-agent"])) {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(renderCabinet(user, servers));
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Profile-Update-Interval", "12");
    res.setHeader(
      "Subscription-Userinfo",
      "expire=" + Math.floor(new Date(user.subscription_expires).getTime() / 1000)
    );
    res.end(lines.join("\n") + (lines.length ? "\n" : ""));
  } catch (e) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("server error");
  }
};
