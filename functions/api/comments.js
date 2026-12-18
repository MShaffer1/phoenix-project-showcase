// The Phoenix Project comments API
// Cloudflare Pages Function: place at functions/api/comments.js
//
// Bindings / variables it expects (set in the Cloudflare dashboard,
// Workers & Pages > your Pages project > Settings):
//   DB                     D1 database binding (variable name: DB)
//   TURNSTILE_SECRET_KEY   secret, from your Turnstile widget
//   COMMENTS_IP_SALT       optional secret, any long random string;
//                          used only to hash commenter IPs for rate limits
//
// GET  /api/comments?page=/about   -> approved comments for that page
// POST /api/comments               -> saves a new comment as 'pending'

const MAX_NAME = 60;
const MAX_EMAIL = 254;
const MAX_BODY = 2000;
const MAX_LINKS = 2;
const RATE_LIMIT_PER_HOUR = 5;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// One canonical key per page, so /about, /about.html and /about/
// all share the same comment thread.
function normalizePage(raw) {
  if (typeof raw !== "string") return null;
  let page = raw.trim();
  if (!page.startsWith("/") || page.length > 300) return null;
  page = page.split(/[?#]/)[0];
  try {
    page = decodeURIComponent(page);
  } catch {
    return null;
  }
  page = page.replace(/\/index\.html$/i, "/");
  page = page.replace(/\.html$/i, "");
  if (page.length > 1) page = page.replace(/\/+$/, "");
  if (!/^\/[A-Za-z0-9\-._~!$&'()*+,;=:@%/]*$/.test(page)) return null;
  return page || "/";
}

function cleanText(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

async function hashIp(ip, salt) {
  const data = new TextEncoder().encode(`${salt || ""}:${ip || "unknown"}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyTurnstile(env, token, ip, hostname) {
  if (!env.TURNSTILE_SECRET_KEY || !token) return false;
  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token,
  });
  if (ip) body.set("remoteip", ip);
  const res = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body },
  );
  if (!res.ok) return false;
  const outcome = await res.json();
  if (!outcome.success) return false;
  // The token must have been issued for this site, not another one.
  if (outcome.hostname && hostname && outcome.hostname !== hostname) {
    return false;
  }
  return true;
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: "Comments are not set up yet." }, 503);
  const url = new URL(request.url);
  const page = normalizePage(url.searchParams.get("page") || "");
  if (!page) return json({ error: "Missing page." }, 400);

  const { results } = await env.DB.prepare(
    `SELECT id, name, body, created_at
       FROM comments
      WHERE page_path = ? AND status = 'approved'
      ORDER BY created_at ASC, id ASC
      LIMIT 200`,
  )
    .bind(page)
    .all();

  return json({ comments: results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "Comments are not set up yet." }, 503);

  // Same-site only: reject cross-origin posts outright.
  const origin = request.headers.get("Origin");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      return json({ error: "Invalid request." }, 400);
    }
    if (originHost !== new URL(request.url).host) {
      return json({ error: "Invalid request." }, 403);
    }
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  // Honeypot: real readers never see or fill this field.
  if (payload.website) return json({ ok: true, status: "pending" }, 201);

  const page = normalizePage(payload.page || "");
  const name = cleanText(payload.name, MAX_NAME);
  const email = cleanText(payload.email, MAX_EMAIL).toLowerCase();
  const bodyText =
    typeof payload.comment === "string"
      ? payload.comment.replace(/\r\n/g, "\n").trim().slice(0, MAX_BODY)
      : "";

  if (!page) return json({ error: "Missing page." }, 400);
  if (name.length < 2) return json({ error: "Please add your name." }, 400);
  if (bodyText.length < 2) {
    return json({ error: "Please write a comment first." }, 400);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "That email does not look complete." }, 400);
  }
  const linkCount = (bodyText.match(/https?:\/\/|www\./gi) || []).length;
  if (linkCount > MAX_LINKS) {
    return json({ error: "Please include at most two links." }, 400);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "";
  const hostname = new URL(request.url).hostname;
  const human = await verifyTurnstile(
    env,
    typeof payload.turnstileToken === "string" ? payload.turnstileToken : "",
    ip,
    hostname,
  );
  if (!human) {
    return json(
      { error: "The bot check did not pass. Please try again." },
      403,
    );
  }

  const ipHash = await hashIp(ip, env.COMMENTS_IP_SALT);
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM comments
      WHERE ip_hash = ? AND created_at > datetime('now', '-1 hour')`,
  )
    .bind(ipHash)
    .first();
  if (recent && recent.n >= RATE_LIMIT_PER_HOUR) {
    return json(
      { error: "That is a lot of comments in one hour. Please try later." },
      429,
    );
  }

  await env.DB.prepare(
    `INSERT INTO comments (page_path, name, email, body, status, ip_hash)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
  )
    .bind(page, name, email || null, bodyText, ipHash)
    .run();

  return json({ ok: true, status: "pending" }, 201);
}
