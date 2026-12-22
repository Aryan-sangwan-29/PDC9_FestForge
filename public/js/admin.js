(function () {
  async function requireAdminAuth() {
    try {
      var res = await fetch("/api/auth/me");
      var data = await res.json();
      if (!data || !data.loggedIn) {
        window.location.href = "adminlogin.html";
        return false;
      }
      return true;
    } catch (err) {
      window.location.href = "adminlogin.html";
      return false;
    }
  }

  async function logoutAdmin() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "adminlogin.html";
  }

  async function createEvent(data) {
    var res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    return res.json();
  }

  async function deleteEvent(eventId) {
    var res = await fetch("/api/events/" + encodeURIComponent(eventId), { method: "DELETE" });
    return res.json();
  }

  async function addBudgetAllocation(eventId, data) {
    var res = await fetch("/api/events/" + encodeURIComponent(eventId) + "/allocations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    return res.json();
  }

  async function deleteBudgetAllocation(allocationId) {
    var res = await fetch("/api/allocations/" + encodeURIComponent(allocationId), { method: "DELETE" });
    return res.json();
  }

  async function addSponsor(eventId, payload) {
    var res = await fetch("/api/events/" + encodeURIComponent(eventId) + "/sponsors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return res.json();
  }

  async function updateSponsor(sponsorId, payload) {
    var res = await fetch("/api/sponsors/" + encodeURIComponent(sponsorId), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return res.json();
  }

  async function toggleSponsorStatus(sponsorId) {
    var res = await fetch("/api/sponsors/" + encodeURIComponent(sponsorId) + "/toggle", { method: "PATCH" });
    return res.json();
  }

  async function deleteSponsor(sponsorId) {
    var res = await fetch("/api/sponsors/" + encodeURIComponent(sponsorId), { method: "DELETE" });
    return res.json();
  }

  async function addExpense(eventId, payload) {
    var res = await fetch("/api/events/" + encodeURIComponent(eventId) + "/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return res.json();
  }

  async function deleteExpense(expenseId) {
    var res = await fetch("/api/expenses/" + encodeURIComponent(expenseId), { method: "DELETE" });
    return res.json();
  }

  async function updateEventBudgetAndOps(eventId, budgetTotal, opsNote) {
    var res = await fetch("/api/events/" + encodeURIComponent(eventId) + "/ops", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ budgetTotal: budgetTotal, opsNote: opsNote })
    });
    return res.json();
  }

  async function inspectTicketForEvent(eventId, rawCode) {
    var res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: eventId, code: rawCode })
    });
    return res.json();
  }

  async function setTicketStatus(ticketId, nextStatus) {
    var res = await fetch("/api/tickets/" + encodeURIComponent(ticketId) + "/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus })
    });
    return res.json();
  }

  window.FestForgeAdmin = {
    requireAdminAuth: requireAdminAuth,
    logoutAdmin: logoutAdmin,
    createEvent: createEvent,
    deleteEvent: deleteEvent,
    addBudgetAllocation: addBudgetAllocation,
    deleteBudgetAllocation: deleteBudgetAllocation,
    addSponsor: addSponsor,
    toggleSponsorStatus: toggleSponsorStatus,
    updateSponsor: updateSponsor,
    deleteSponsor: deleteSponsor,
    addExpense: addExpense,
    deleteExpense: deleteExpense,
    updateEventBudgetAndOps: updateEventBudgetAndOps,
    inspectTicketForEvent: inspectTicketForEvent,
    setTicketStatus: setTicketStatus
  };
})();
