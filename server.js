const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 3000;

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@festforge.in").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "ChangeMe123!";
const SESSION_SECRET = process.env.SESSION_SECRET || "festforge-dev-secret";
const COOKIE_NAME = "ff_admin_session";

app.use(cors());
app.use(express.json());
app.use((req, res, next) => { if (/^\/(server\.js|package(-lock)?\.json|vercel\.json|prisma|\.env|\.git)(\/|$)/i.test(req.path)) return res.status(404).end(); next(); });
app.use(express.static(path.join(__dirname, "public")));

function signSession(email) {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + 86400000 * 7 })).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return payload + "." + sig;
}

function verifySession(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  if (sig !== expected) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function getCookie(req, name) {
  const header = req.headers.cookie || "";
  const parts = header.split(";").map((p) => p.trim());
  for (const p of parts) {
    if (p.startsWith(name + "=")) return decodeURIComponent(p.slice(name.length + 1));
  }
  return null;
}

function requireAdmin(req, res, next) {
  const session = verifySession(getCookie(req, COOKIE_NAME));
  if (!session) return res.status(401).json({ ok: false, message: "Admin login required." });
  req.admin = session;
  next();
}

function makeCode(eventName) {
  const prefix = (eventName || "EVT").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6) || "EVT";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  for (let i = 0; i < 6; i++) rand += chars.charAt(Math.floor(Math.random() * chars.length));
  return prefix + "-" + rand;
}

app.get("/api/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: "connected" });
  } catch (err) {
    res.status(503).json({ ok: false, db: "unreachable", error: err?.message || String(err) });
  }
});

// Auth
app.post("/api/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ ok: false, message: "Invalid email or password." });
  }
  const token = signSession(email);
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`
  );
  res.json({ ok: true, email });
});

app.post("/api/auth/logout", (req, res) => {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
  res.json({ ok: true });
});

app.get("/api/auth/me", (req, res) => {
  const session = verifySession(getCookie(req, COOKIE_NAME));
  res.json({ loggedIn: Boolean(session), email: session ? session.email : null });
});

let seedPromise = null;
async function ensureSeed() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const count = await prisma.event.count();
    if (count === 0) {
      await prisma.event.create({
        data: {
          eventId: "evtDamru",
          name: "Damru",
          collegeName: "Rishihood University",
          festDetails: "Annual Cultural & Stage Night",
          date: "2026-12-28",
          venue: "Main Amphitheatre",
          vipPrice: 999,
          normalPrice: 399,
          budgetTotal: 150000,
          opsNote: "Soundcheck at 4:00 PM. Gate B for VIP passes.",
          budgetAllocations: {
            create: [
              { allocationId: "alloc1", category: "Production", label: "Stage & Sound Rig", amount: 90000 },
              { allocationId: "alloc2", category: "Artist", label: "Headliner & Hospitality", amount: 60000 }
            ]
          },
          sponsors: {
            create: [
              {
                sponsorId: "sp1",
                name: "Prera Audio",
                companyDetails: "Live sound & PA partner",
                whatSponsorGives: "Line array + cash grant",
                deliverablesFromUs: "LED stage branding & MC shoutouts",
                deliverablesFromThem: "2x front-fill stacks",
                isMonetary: true,
                isInKind: true,
                inKindDetails: "Audio monitors & cables",
                inKindValue: 30000,
                amount: 50000,
                loopStatus: "IN_LOOP",
                approvalStatus: "APPROVED",
                arrivalStatus: "ARRIVED",
                mouStatus: "SIGNED",
                status: "ARRIVED"
              }
            ]
          },
          expenses: {
            create: [
              { expenseId: "ex1", category: "Production", title: "Line Array & Stage Rig", amount: 65000 },
              { expenseId: "ex2", category: "Artist", title: "Artist Advance", amount: 22000 }
            ]
          }
        }
      });
    }
  })().catch((err) => {
    seedPromise = null;
    console.error("Seed error:", err?.message || err);
  });
  return seedPromise;
}

// Public
app.get("/api/events", async (req, res) => {
  try {
    await ensureSeed();
    const events = await prisma.event.findMany({
      include: { sponsors: true, expenses: true, tickets: true, budgetAllocations: true },
      orderBy: { id: "desc" }
    });
    res.json(events);
  } catch (err) {
    res.status(503).json({ ok: false, message: "Database unavailable.", error: err?.message || String(err) });
  }
});

app.get("/api/tickets", async (req, res) => {
  try {
    const where = req.query.eventId ? { eventId: String(req.query.eventId) } : {};
    const tickets = await prisma.ticket.findMany({ where, orderBy: { id: "desc" } });
    res.json(tickets);
  } catch (err) {
    res.status(503).json({ ok: false, message: "Database unavailable.", error: err?.message || String(err) });
  }
});

app.post("/api/tickets", async (req, res) => {
  try {
    const p = req.body;
    const evt = await prisma.event.findUnique({ where: { eventId: p.eventId } });
    if (!evt) return res.status(404).json({ ok: false, message: "Event not found." });

    const areaType = p.areaType === "VIP" ? "VIP" : "NON_VIP";
    const priceShown = areaType === "VIP" ? evt.vipPrice : evt.normalPrice;

    const ticket = await prisma.ticket.create({
      data: {
        ticketId: "tkt_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
        uniqueCode: makeCode(evt.name),
        eventId: evt.eventId,
        eventName: evt.name,
        collegeName: String(p.collegeName || evt.collegeName).trim(),
        festDetails: String(p.festDetails || evt.festDetails).trim(),
        buyerName: String(p.buyerName || "").trim(),
        buyerEmail: String(p.buyerEmail || "").trim(),
        areaType,
        priceShown
      }
    });
    res.json({ ok: true, ticket, event: evt });
  } catch (err) {
    res.status(503).json({ ok: false, message: "Database unavailable.", error: err?.message || String(err) });
  }
});

// Admin Events
app.post("/api/events", requireAdmin, async (req, res) => {
  const d = req.body;
  const evt = await prisma.event.create({
    data: {
      eventId: "evt_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      name: String(d.name || "").trim(),
      collegeName: String(d.collegeName || "").trim(),
      festDetails: String(d.festDetails || "").trim(),
      date: String(d.date || ""),
      venue: String(d.venue || "").trim(),
      vipPrice: Number(d.vipPrice || 0),
      normalPrice: Number(d.normalPrice || 0),
      budgetTotal: Number(d.budgetTotal || 0),
      opsNote: String(d.opsNote || "").trim()
    },
    include: { sponsors: true, expenses: true, tickets: true, budgetAllocations: true }
  });
  res.json(evt);
});

app.delete("/api/events/:eventId", requireAdmin, async (req, res) => {
  await prisma.event.delete({ where: { eventId: req.params.eventId } });
  res.json({ ok: true });
});

app.put("/api/events/:eventId/ops", requireAdmin, async (req, res) => {
  const evt = await prisma.event.update({
    where: { eventId: req.params.eventId },
    data: {
      budgetTotal: Number(req.body.budgetTotal || 0),
      opsNote: String(req.body.opsNote || "").trim()
    }
  });
  res.json(evt);
});

// Budget Allocations
app.post("/api/events/:eventId/allocations", requireAdmin, async (req, res) => {
  const b = req.body;
  const alloc = await prisma.budgetAllocation.create({
    data: {
      allocationId: "alloc_" + Date.now() + "_" + Math.floor(Math.random() * 100),
      eventId: req.params.eventId,
      category: String(b.category || "Production").trim(),
      label: String(b.label || "").trim(),
      amount: Number(b.amount || 0)
    }
  });
  res.json(alloc);
});

app.post("/api/events/:eventId/allocations/bulk", requireAdmin, async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const replace = Boolean(req.body.replace);
  if (replace) {
    await prisma.budgetAllocation.deleteMany({ where: { eventId: req.params.eventId } });
  }
  const created = [];
  for (let i = 0; i < items.length; i++) {
    const b = items[i];
    const row = await prisma.budgetAllocation.create({
      data: {
        allocationId: "alloc_" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 1000),
        eventId: req.params.eventId,
        category: String(b.category || "Operations").trim(),
        label: String(b.label || "Allocated").trim(),
        amount: Math.max(0, Math.round(Number(b.amount || 0)))
      }
    });
    created.push(row);
  }
  res.json({ ok: true, allocations: created });
});

app.delete("/api/allocations/:allocationId", requireAdmin, async (req, res) => {
  await prisma.budgetAllocation.delete({ where: { allocationId: req.params.allocationId } });
  res.json({ ok: true });
});

// Sponsors
app.post("/api/events/:eventId/sponsors", requireAdmin, async (req, res) => {
  const s = req.body;
  const arrival = s.arrivalStatus || s.status || "COMING";
  const sp = await prisma.sponsor.create({
    data: {
      sponsorId: "sp_" + Date.now() + "_" + Math.floor(Math.random() * 100),
      eventId: req.params.eventId,
      name: String(s.name || "").trim(),
      companyDetails: String(s.companyDetails || "").trim(),
      whatSponsorGives: String(s.whatSponsorGives || "").trim(),
      deliverablesFromUs: String(s.deliverablesFromUs || "").trim(),
      deliverablesFromThem: String(s.deliverablesFromThem || "").trim(),
      isMonetary: Boolean(s.isMonetary),
      isInKind: Boolean(s.isInKind),
      inKindDetails: String(s.inKindDetails || "").trim(),
      inKindValue: Number(s.inKindValue || 0),
      amount: Number(s.amount || 0),
      loopStatus: s.loopStatus === "NOT_IN_LOOP" ? "NOT_IN_LOOP" : "IN_LOOP",
      approvalStatus: ["APPROVED", "REJECTED"].includes(s.approvalStatus) ? s.approvalStatus : "PENDING",
      arrivalStatus: ["ARRIVED", "NOT_COMING"].includes(arrival) ? arrival : "COMING",
      mouStatus: s.mouStatus === "SIGNED" ? "SIGNED" : "NOT_SIGNED",
      status: arrival === "ARRIVED" ? "ARRIVED" : "NOT_ARRIVED"
    }
  });
  res.json(sp);
});

app.patch("/api/sponsors/:sponsorId/toggle", requireAdmin, async (req, res) => {
  const existing = await prisma.sponsor.findUnique({ where: { sponsorId: req.params.sponsorId } });
  if (!existing) return res.status(404).json({ error: "Not found" });
  const nextArrival = existing.arrivalStatus === "ARRIVED" ? "COMING" : "ARRIVED";
  const updated = await prisma.sponsor.update({
    where: { sponsorId: req.params.sponsorId },
    data: {
      arrivalStatus: nextArrival,
      status: nextArrival === "ARRIVED" ? "ARRIVED" : "NOT_ARRIVED"
    }
  });
  res.json(updated);
});

app.delete("/api/sponsors/:sponsorId", requireAdmin, async (req, res) => {
  await prisma.sponsor.delete({ where: { sponsorId: req.params.sponsorId } });
  res.json({ ok: true });
});

// Expenses
app.post("/api/events/:eventId/expenses", requireAdmin, async (req, res) => {
  const ex = await prisma.expense.create({
    data: {
      expenseId: "ex_" + Date.now() + "_" + Math.floor(Math.random() * 100),
      eventId: req.params.eventId,
      category: String(req.body.category || "General").trim(),
      title: String(req.body.title || "").trim(),
      amount: Number(req.body.amount || 0)
    }
  });
  res.json(ex);
});

app.delete("/api/expenses/:expenseId", requireAdmin, async (req, res) => {
  await prisma.expense.delete({ where: { expenseId: req.params.expenseId } });
  res.json({ ok: true });
});

// Scan
app.post("/api/scan", requireAdmin, async (req, res) => {
  const eventId = String(req.body.eventId || "");
  const code = String(req.body.code || "").trim().toUpperCase();
  if (!code) return res.json({ ok: false, reason: "EMPTY", message: "Enter or scan a ticket code." });

  const ticket = await prisma.ticket.findUnique({ where: { uniqueCode: code } });
  if (!ticket) return res.json({ ok: false, reason: "NOT_FOUND", message: "Ticket code not found in database." , alreadyProcessed: ticket.status !== "PENDING", scanNotice: ticket.status === "APPROVED" ? "APPROVED EARLIER — Already scanned and approved." : (ticket.status === "REJECTED" ? "REJECTED EARLIER — Already scanned and rejected." : null)});
  if (ticket.eventId !== eventId) {
    return res.json({ ok: false, reason: "WRONG_EVENT", message: "Wrong event: this pass belongs to " + ticket.eventName + "." });
  }

  const updated = await prisma.ticket.update({
    where: { uniqueCode: code },
    data: { scanCount: { increment: 1 }, scannedAt: new Date() }
  });
  res.json({ ok: true, ticket: updated });
});

app.post("/api/tickets/:ticketId/status", requireAdmin, async (req, res) => {
  const existing = await prisma.ticket.findUnique({ where: { ticketId: req.params.ticketId } });
  if (!existing) return res.status(404).json({ error: "Not found" });
  if (existing.status !== "PENDING") return res.json(existing);

  const updated = await prisma.ticket.update({
    where: { ticketId: req.params.ticketId },
    data: {
      status: req.body.status === "APPROVED" ? "APPROVED" : "REJECTED",
      scannedAt: new Date()
    }
  });
  res.json(updated);
});

ensureSeed();

if (!process.env.VERCEL) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log("PDC9 FestForge running at http://localhost:" + PORT);
  });
}

module.exports = app;