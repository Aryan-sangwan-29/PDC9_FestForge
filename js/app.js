(function () {
  var storageKey = "festForgeStateV1";

  var defaultState = {
    adminAuth: {
      email: "admin@festforge.in",
      password: "ChangeMe123!",
      loggedIn: false
    },
    events: [],
    tickets: []
  };

  function loadState() {
    try {
      var raw = localStorage.getItem(storageKey);
      if (!raw) return JSON.parse(JSON.stringify(defaultState));
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.events)) parsed.events = [];
      if (!Array.isArray(parsed.tickets)) parsed.tickets = [];
      if (!parsed.adminAuth) parsed.adminAuth = Object.assign({}, defaultState.adminAuth);
      return parsed;
    } catch (err) {
      return JSON.parse(JSON.stringify(defaultState));
    }
  }

  function saveState(state) {
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  async function syncFromServer(eventId) {
    var state = loadState();
    var evRes = await fetch("/api/events");
    if (evRes.ok) {
      var events = await evRes.json();
      state.events = Array.isArray(events) ? events : [];
    }
    var tUrl = eventId ? "/api/tickets?eventId=" + encodeURIComponent(eventId) : "/api/tickets";
    var tRes = await fetch(tUrl);
    if (tRes.ok) {
      var tickets = await tRes.json();
      if (eventId) {
        var others = state.tickets.filter(function (t) { return t.eventId !== eventId; });
        state.tickets = others.concat(Array.isArray(tickets) ? tickets : []);
      } else {
        state.tickets = Array.isArray(tickets) ? tickets : [];
      }
    }
    saveState(state);
    return state;
  }

  function getEvents() { return loadState().events; }

  function getEventById(eventId) {
    var events = loadState().events;
    for (var i = 0; i < events.length; i++) {
      if (events[i].eventId === eventId) return events[i];
    }
    return null;
  }

  function getTicketsByEvent(eventId) {
    return loadState().tickets.filter(function (t) { return t.eventId === eventId; });
  }

  async function createTicket(payload) {
    var res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    var data = await res.json();
    if (data && data.ok && data.ticket) {
      var state = loadState();
      state.tickets.unshift(data.ticket);
      saveState(state);
    }
    return data;
  }

  function getQueryParam(key) { return new URLSearchParams(window.location.search).get(key); }
  function formatMoney(amount) { return "₹" + Number(amount || 0).toLocaleString("en-IN"); }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderQrCanvas(targetEl, text, size) {
    targetEl.innerHTML = "";
    var px = size || 180;
    if (window.QRCode) {
      new window.QRCode(targetEl, {
        text: text, width: px, height: px,
        colorDark: "#0a0c10", colorLight: "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.H
      });
      return;
    }
    var fallback = document.createElement("div");
    fallback.textContent = text;
    fallback.style.color = "#0a0c10";
    fallback.style.fontWeight = "700";
    targetEl.appendChild(fallback);
  }

  function downloadTicketPng(ticket, qrContainerEl) {
    var canvas = document.createElement("canvas");
    canvas.width = 760; canvas.height = 420;
    var ctx = canvas.getContext("2d");

    ctx.fillStyle = "#0e1219"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#d6a84f"; ctx.lineWidth = 3; ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    ctx.fillStyle = "#d6a84f"; ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText("PDC9 FESTFORGE · OFFICIAL PASS", 38, 56);

    ctx.fillStyle = "#f4efe6"; ctx.font = "bold 32px system-ui, sans-serif";
    ctx.fillText(ticket.eventName, 38, 102);

    ctx.fillStyle = "#9aa7b8"; ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(ticket.collegeName + " · " + ticket.festDetails, 38, 134);

    ctx.fillStyle = "#f4efe6"; ctx.font = "18px system-ui, sans-serif";
    ctx.fillText("Attendee: " + ticket.buyerName, 38, 198);
    ctx.fillText("Zone: " + (ticket.areaType === "VIP" ? "VIP Area" : "Non-VIP Area"), 38, 232);
    ctx.fillText("Ticket Price: " + formatMoney(ticket.priceShown) + " (Optional Payment)", 38, 266);

    ctx.fillStyle = "#d6a84f"; ctx.font = "bold 20px monospace";
    ctx.fillText("CODE: " + ticket.uniqueCode, 38, 332);

    var source = qrContainerEl ? (qrContainerEl.querySelector("img") || qrContainerEl.querySelector("canvas")) : null;
    if (source) {
      ctx.fillStyle = "#ffffff"; ctx.fillRect(512, 76, 206, 206);
      try { ctx.drawImage(source, 522, 86, 186, 186); } catch (e) {}
    }

    var link = document.createElement("a");
    link.download = ticket.uniqueCode + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  window.FestForgeApp = {
    storageKey: storageKey, loadState: loadState, saveState: saveState,
    syncFromServer: syncFromServer,
    getEvents: getEvents, getEventById: getEventById, getTicketsByEvent: getTicketsByEvent,
    createTicket: createTicket, getQueryParam: getQueryParam, formatMoney: formatMoney,
    escapeHtml: escapeHtml, renderQrCanvas: renderQrCanvas, downloadTicketPng: downloadTicketPng
  };
})();
