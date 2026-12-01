// Netlify Function: receives { name, email, result } from the quiz and creates/updates a contact in GoHighLevel.
// Secrets come from Netlify environment variables (never put them in index.html):
//   GHL_API_KEY      = Private Integration token (pit-...), Contacts Write scope
//   GHL_LOCATION_ID  = GHL sub-account Location ID

const GHL_URL = "https://services.leadconnectorhq.com/contacts/upsert";

const reply = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body)
});

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { ok: false, error: "Method not allowed" });

  let data;
  try { data = JSON.parse(event.body || "{}"); }
  catch (_) { return reply(400, { ok: false, error: "Invalid JSON" }); }

  const name = String(data.name || "").trim().slice(0, 80);
  const email = String(data.email || "").trim().toLowerCase().slice(0, 254);
  const result = String(data.result || "").trim().slice(0, 60);

  if (!name) return reply(400, { ok: false, error: "Name is required" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { ok: false, error: "Valid email is required" });

  const apiKey = process.env.GHL_API_KEY;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!apiKey || !locationId) {
    console.error("Missing GHL_API_KEY or GHL_LOCATION_ID environment variable");
    return reply(500, { ok: false, error: "Server is not configured" });
  }

  const tags = ["quiz-lead", "homeschool-mama-quiz"];
  if (result) tags.push("result-" + slug(result));

  try {
    const res = await fetch(GHL_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        Version: "2021-07-28",
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        locationId,
        firstName: name,
        email,
        tags,
        source: "Which Homeschool Mama Are You quiz"
      })
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("GHL error", res.status, text.slice(0, 500));
      return reply(502, { ok: false, error: "Could not save contact" });
    }
    return reply(200, { ok: true });
  } catch (err) {
    console.error("GHL request failed", err && err.message);
    return reply(502, { ok: false, error: "Could not reach GHL" });
  }
};
