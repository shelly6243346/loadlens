/* LoadLens desk. All state stays in localStorage. Estimates come from estimate.js. */
(function () {
  const STAGES = [
    { id: "new", label: "New lead" },
    { id: "survey", label: "Survey in progress" },
    { id: "quoted", label: "Quote sent" },
    { id: "booked", label: "Booked" },
    { id: "moved", label: "Moved" },
    { id: "review", label: "Review" }
  ];
  const TITLES = {
    dashboard: "Dashboard",
    inbox: "Inbox",
    inventory: "Inventory",
    quotes: "Quotes",
    pipeline: "Pipeline",
    calendar: "Calendar",
    settings: "Settings"
  };

  let state;
  let storageError = false;
  const ui = {
    query: "",
    filter: "all",
    month: null,
    selectedDate: "",
    reply: "",
    replyLead: "",
    menu: false
  };

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function money(n) { return LoadLensEstimate.money(n); }

  function ymd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function parseYmd(value) {
    const parts = String(value || "").split("-");
    if (parts.length !== 3) return null;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function addDays(date, days) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + days);
    return next;
  }

  function formatDay(value) {
    const date = parseYmd(value);
    if (!date) return "Date not set";
    return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  }

  function formatWhen(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    if (ymd(date) === ymd(new Date())) return time;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + time;
  }

  function nid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 8);
  }

  function cssEscape(value) {
    if (window.CSS && CSS.escape) return CSS.escape(value);
    return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function stageLabel(id) {
    const found = STAGES.find(function (stage) { return stage.id === id; });
    return found ? found.label : id;
  }

  function channelLabel(id) {
    return { whatsapp: "WhatsApp", text: "Text", web: "Web chat" }[id] || "Chat";
  }

  function route() {
    const raw = (location.hash || "#dashboard").replace(/^#/, "");
    const parts = raw.split("/").filter(Boolean);
    const name = parts[0] || "dashboard";
    const known = Object.keys(TITLES);
    return { name: known.indexOf(name) === -1 ? "dashboard" : name, id: parts[1] || "" };
  }

  function leadById(id) {
    return state.leads.find(function (lead) { return lead.id === id; }) || null;
  }

  function itemsOf(id) { return state.inventories[id] || []; }

  function messagesOf(id) { return state.messages[id] || []; }

  function lastTime(lead) {
    const messages = messagesOf(lead.id);
    if (!messages.length) return new Date(lead.updatedAt || 0).getTime();
    return new Date(messages[messages.length - 1].at).getTime();
  }

  function threads() {
    return state.leads.slice().sort(function (a, b) { return lastTime(b) - lastTime(a); });
  }

  function hydrate(data) {
    const defaults = LoadLensEstimate.defaultSettings();
    const incoming = data.settings || {};
    const settings = Object.assign({}, defaults, incoming);
    settings.rates = Object.assign({}, defaults.rates, incoming.rates || {});
    settings.handlingRate = Object.assign({}, defaults.handlingRate, incoming.handlingRate || {});
    settings.fees = Object.assign({}, defaults.fees, incoming.fees || {});
    settings.feeLabels = defaults.feeLabels;
    settings.crewCuft = Object.assign({}, defaults.crewCuft, incoming.crewCuft || {});
    settings.crewLbs = Object.assign({}, defaults.crewLbs, incoming.crewLbs || {});
    settings.trucks = Array.isArray(incoming.trucks) && incoming.trucks.length ? incoming.trucks : defaults.trucks;
    data.settings = settings;
    data.messages = data.messages || {};
    data.inventories = data.inventories || {};
    data.quotes = data.quotes || {};
    data.jobs = Array.isArray(data.jobs) ? data.jobs : [];
    data.leads = Array.isArray(data.leads) ? data.leads : [];
    data.leads.forEach(function (lead) {
      lead.access = Object.assign(LoadLensEstimate.blankAccess(), lead.access || {});
      if (!data.messages[lead.id]) data.messages[lead.id] = [];
      if (!data.inventories[lead.id]) data.inventories[lead.id] = [];
    });
    return data;
  }

  function save() {
    try {
      LoadLensStore.save(state);
      storageError = false;
    } catch (err) {
      storageError = true;
    }
  }

  function toast(text) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = "";
    window.setTimeout(function () { el.textContent = text; }, 30);
  }

  function mark() {
    return '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#f4efe6"/><circle cx="14" cy="14" r="6.5" fill="none" stroke="#1e4a42" stroke-width="2"/><circle cx="14" cy="14" r="2.2" fill="#c4622d"/><path d="M19 19 L25 25" stroke="#1e4a42" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  function followUpDue(lead) {
    const quote = state.quotes[lead.id];
    if (!quote || quote.status !== "sent" || !quote.sentAt || quote.followUpSentAt) return false;
    const ageDays = (Date.now() - new Date(quote.sentAt).getTime()) / 86400000;
    if (ageDays < Number(state.settings.followUpDays)) return false;
    const replied = messagesOf(lead.id).some(function (message) {
      return message.role === "customer" && new Date(message.at) > new Date(quote.sentAt);
    });
    return !replied;
  }

  function resolveQuote(lead) {
    const items = itemsOf(lead.id);
    const rec = LoadLensEstimate.recommend(items, lead.access, state.settings);
    const quote = state.quotes[lead.id] || null;
    if (quote && quote.locked) {
      return {
        quote: quote,
        rec: rec,
        items: items,
        locked: true,
        crew: quote.locked.crew,
        hours: quote.locked.hours,
        truck: {
          id: quote.locked.truckId,
          name: quote.locked.truckName,
          capacity: quote.locked.truckCapacity
        },
        trucksNeeded: quote.locked.trucksNeeded,
        mode: quote.locked.mode,
        price: quote.locked
      };
    }
    const crew = quote && quote.crew != null ? Number(quote.crew) : rec.crew;
    const truckId = quote && quote.truckId ? quote.truckId : rec.truck.id;
    const truck = state.settings.trucks.find(function (row) { return row.id === truckId; }) || rec.truck;
    const hours = quote && quote.hours != null ? Number(quote.hours) : rec.hours.billed;
    const trucksNeeded = LoadLensEstimate.trucksNeeded(rec.totals.cuft, truck);
    const mode = quote ? quote.mode : (lead.preferredMode || "hourly");
    const price = LoadLensEstimate.price({
      crew: crew,
      hours: hours,
      truck: truck,
      trucksNeeded: trucksNeeded,
      items: items,
      mode: mode,
      discount: quote ? quote.discount : 0,
      extras: quote ? quote.extras : [],
      settings: state.settings,
      ready: rec.ready
    });
    return {
      quote: quote, rec: rec, items: items, locked: false,
      crew: crew, hours: hours, truck: truck, trucksNeeded: trucksNeeded, mode: mode, price: price
    };
  }

  function snapshot(resolved) {
    const price = resolved.price;
    return {
      lines: price.lines,
      subtotal: price.subtotal,
      tax: price.tax,
      total: price.total,
      deposit: price.deposit,
      rate: price.rate,
      mode: resolved.mode,
      crew: resolved.crew,
      hours: resolved.hours,
      truckId: resolved.truck.id,
      truckName: resolved.truck.name,
      truckCapacity: resolved.truck.capacity,
      trucksNeeded: resolved.trucksNeeded,
      totals: resolved.rec.totals
    };
  }

  function nextNumber() {
    let max = 2429;
    Object.keys(state.quotes).forEach(function (id) {
      const quote = state.quotes[id];
      if (!quote || !quote.number) return;
      const n = parseInt(String(quote.number).replace(/\D/g, ""), 10);
      if (n > max) max = n;
    });
    return "QL-" + (max + 1);
  }

  function ensureQuote(lead) {
    if (!state.quotes[lead.id]) {
      state.quotes[lead.id] = {
        number: nextNumber(),
        mode: lead.preferredMode || "hourly",
        status: "draft",
        crew: null,
        truckId: null,
        hours: null,
        discount: 0,
        extras: [],
        customerNote: "",
        followUp: "",
        followUpSentAt: null,
        submittedAt: null,
        approvedAt: null,
        sentAt: null,
        bookedAt: null,
        depositPaid: 0,
        locked: null
      };
      save();
    }
    return state.quotes[lead.id];
  }

  function fillTemplate(total, name) {
    return String(state.settings.followUpTemplate).replace(/\{(\w+)\}/g, function (_, key) {
      const vars = {
        name: name.split(" ")[0],
        company: state.settings.companyName,
        total: money(total)
      };
      return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : "";
    });
  }

  function customerBlurb(lead, quote, snap) {
    const modeLine = snap.mode === "flat"
      ? "Binding price: " + money(snap.total) + ". This holds if the inventory does not change."
      : "Hourly: " + money(snap.total) + " for " + snap.hours + " hours, then " + money(snap.rate) + " per hour if it runs longer.";
    const note = quote.customerNote ? " " + quote.customerNote : "";
    return "Quote " + quote.number + " from " + state.settings.companyName + ". " +
      (lead.origin || "Origin") + " to " + (lead.destination || "destination") + ". " +
      snap.totals.pieces + " pieces, " + snap.totals.cuft + " cu ft, about " +
      snap.totals.lbs.toLocaleString("en-US") + " lb. " +
      snap.crew + " movers, " + snap.truckName + ". " + modeLine +
      " Deposit to book: " + money(snap.deposit) + "." + note +
      " Reply in this thread to book.";
  }

  function ensureMoveJob(lead) {
    const exists = state.jobs.some(function (job) { return job.leadId === lead.id && job.kind === "move"; });
    if (exists) return;
    const today = ymd(new Date());
    let date = lead.moveDate || lead.requestedDate;
    if (!date || date < today) date = ymd(addDays(new Date(), 7));
    lead.moveDate = date;
    state.jobs.push({
      id: nid("job"),
      leadId: lead.id,
      date: date,
      time: "08:00",
      kind: "move",
      title: "Move · " + lead.name
    });
  }

  function pushMessage(lead, role, text) {
    messagesOf(lead.id).push({
      id: nid("m"),
      role: role,
      at: new Date().toISOString(),
      text: text,
      attachments: []
    });
    lead.updatedAt = new Date().toISOString();
  }

  function ask(title, body, confirmLabel) {
    return new Promise(function (resolve) {
      const dlg = document.createElement("dialog");
      dlg.className = "modal";
      dlg.innerHTML = '<form method="dialog"><div class="dialog-body"><h2>' + esc(title) + "</h2><p>" + esc(body) +
        '</p><menu><button class="btn btn-ghost" value="cancel" type="submit">Cancel</button><button class="btn btn-primary" value="confirm" type="submit">' +
        esc(confirmLabel || "Confirm") + "</button></menu></div></form>";
      document.body.appendChild(dlg);
      dlg.addEventListener("close", function () {
        const yes = dlg.returnValue === "confirm";
        dlg.remove();
        resolve(yes);
      });
      dlg.showModal();
    });
  }

  function hoursList(rec) {
    const hours = rec.hours;
    const settings = state.settings;
    const rows = [
      "Handling: " + rec.totals.cuft + " cu ft ÷ " + hours.rate + " cu ft/hour = " + hours.handling + " h"
    ];
    if (hours.travel) rows.push("Travel between addresses: " + hours.travel + " h");
    if (hours.stairs) rows.push("Stairs: " + hours.flights + " flights × " + settings.hoursPerFlight + " h = " + hours.stairs + " h");
    if (hours.longCarry) rows.push("Long carry: " + hours.longCarry + " h");
    if (hours.elevator) rows.push("Elevator: " + hours.elevator + " h");
    if (hours.parking) rows.push("Parking: " + hours.parking + " h");
    if (hours.tightTurn) rows.push("Tight stair turn: " + hours.tightTurn + " h");
    rows.push("Raw " + hours.raw + " h, rounded up to the next half hour, then the " + hours.minimum + " hour minimum. Draft hours: " + hours.billed + ".");
    return "<ul>" + rows.map(function (row) { return "<li>" + esc(row) + "</li>"; }).join("") + "</ul>";
  }

  function statusBlock(quote) {
    const map = {
      draft: ["Draft", "Not submitted. The customer cannot see a price.", ""],
      pending: ["Waiting for approval", "An owner needs to approve this before it can be sent.", "pending"],
      approved: ["Approved", "Approved, and still not sent.", "approved"],
      sent: ["Sent", "The figure below is locked to what the customer received.", "sent"],
      booked: ["Booked", "Deposit marked paid in the sample thread.", "booked"],
      closed: ["Closed", "The move is done. The sent figure stays on the record.", "closed"]
    };
    const row = map[quote.status] || map.draft;
    return '<section class="approval ' + row[2] + '"><h2>' + esc(row[0]) + "</h2><p>" + esc(row[1]) + "</p>";
  }

function preferredLead(kind) {
  if (kind === "quotes") {
    return state.leads.find(function (lead) {
      const quote = state.quotes[lead.id];
      return quote && quote.status === "pending";
    }) || state.leads.find(function (lead) { return lead.analyzed; }) || state.leads[0];
  }
  return state.leads.find(function (lead) { return lead.id === "maya"; }) ||
    state.leads.find(function (lead) { return lead.analyzed; }) || state.leads[0];
}

function renderNow(options) {
  options = options || {};
  const current = route();
  if ((current.name === "quotes" || current.name === "inventory") && !current.id) {
    const lead = preferredLead(current.name);
    if (lead) {
      location.hash = "#" + current.name + "/" + lead.id;
      return;
    }
  }
    if (current.name === "inbox" && current.id) {
      const lead = leadById(current.id);
      if (lead && lead.unread) {
        lead.unread = false;
        save();
      }
      if (current.id !== ui.replyLead) {
        ui.reply = "";
        ui.replyLead = current.id;
      }
    }
    if (current.name === "quotes" && current.id && leadById(current.id)) ensureQuote(leadById(current.id));
    const active = document.activeElement;
    const keep = !options.focusHeading && active && active.getAttribute ? active.getAttribute("data-keep") : null;
    const pos = keep && typeof active.selectionStart === "number" ? active.selectionStart : null;
    const main = document.querySelector(".main");
    const scroll = main && !options.focusHeading ? main.scrollTop : 0;
    document.title = TITLES[current.name] + " · LoadLens";
    document.getElementById("app").innerHTML = shell(current);
    const nextMain = document.querySelector(".main");
    if (keep) {
      const next = document.querySelector('[data-keep="' + cssEscape(keep) + '"]');
      if (next) {
        next.focus();
        if (pos != null && next.setSelectionRange) {
          try { next.setSelectionRange(pos, pos); } catch (err) { /* number inputs */ }
        }
      }
    } else if (options.focusHeading) {
      const heading = document.getElementById("page-title");
      if (heading) heading.focus();
      if (nextMain) nextMain.scrollTop = 0;
    } else if (nextMain) {
      nextMain.scrollTop = scroll;
    }
  }

  let paintTimer = 0;
  let paintOptions = null;
  function requestRender(options) {
    const next = options || {};
    if (!paintOptions) paintOptions = next;
    else if (next.focusHeading) paintOptions.focusHeading = true;
    if (paintTimer) return;
    paintTimer = window.setTimeout(function () {
      paintTimer = 0;
      const opts = paintOptions || {};
      paintOptions = null;
      renderNow(opts);
    }, 0);
  }

  function shell(current) {
    const unread = state.leads.filter(function (lead) { return lead.unread; }).length;
    const pending = state.leads.filter(function (lead) {
      const quote = state.quotes[lead.id];
      return quote && quote.status === "pending";
    }).length;
    const pages = [
      ["dashboard", "Dashboard", ""],
      ["inbox", "Inbox", unread ? String(unread) : ""],
      ["inventory", "Inventory", ""],
      ["quotes", "Quotes", pending ? String(pending) : ""],
      ["pipeline", "Pipeline", ""],
      ["calendar", "Calendar", ""],
      ["settings", "Settings", ""]
    ];
    const nav = pages.map(function (page) {
      const href = "#" + page[0];
      const currentAttr = current.name === page[0] ? ' aria-current="page"' : "";
      const count = page[2] ? '<span class="count">' + page[2] + "</span>" : "";
      return '<a href="' + href + '"' + currentAttr + ">" + page[1] + count + "</a>";
    }).join("");
    return '<div class="shell">' +
      '<button class="backdrop' + (ui.menu ? " show" : "") + '" type="button" data-action="menu" aria-label="Close menu"></button>' +
      '<aside class="sidebar' + (ui.menu ? " open" : "") + '" id="sidebar">' +
        '<a class="brand" href="#dashboard">' + mark() + "LoadLens</a>" +
        '<div class="company-block"><p class="name">' + esc(state.settings.companyName) + '</p><p class="meta">' +
          esc(state.settings.city) + " · " + esc(String(state.settings.trucksOwned)) + " trucks · sample</p></div>" +
        '<nav class="side-nav" aria-label="Desk">' + nav + "</nav>" +
        '<div class="side-foot">' +
          '<button type="button" data-action="reset">Reset sample data</button>' +
          '<a href="../index.html">Marketing page</a>' +
          '<a href="../privacy.html">Privacy</a>' +
          '<a href="../terms.html">Terms</a>' +
        "</div>" +
      "</aside>" +
      '<div class="main" id="main" tabindex="-1">' +
        '<header class="topbar">' +
          '<div><button class="btn btn-ghost menu-btn" type="button" data-action="menu" aria-expanded="' + (ui.menu ? "true" : "false") + '" aria-controls="sidebar">Menu</button>' +
          '<p class="eyebrow">Sample data</p><h1 id="page-title" tabindex="-1">' + TITLES[current.name] + "</h1></div>" +
          '<p class="who"><strong>' + esc(state.settings.ownerName) + '</strong><span>Owner · sample login</span></p>' +
        "</header>" +
        (storageError ? '<div class="banner banner-bad"><p>This browser blocked local storage. Changes will disappear on refresh.</p></div>' : "") +
        '<div class="banner"><p><strong>Sample data.</strong> ' + esc(state.settings.companyName) +
          " is fictional. Leads you add stay in this browser until you reset. Estimates use the rules in Settings, not a live model.</p></div>" +
        view(current) +
      "</div></div>";
  }

  function view(current) {
    if (current.name === "dashboard") return viewDashboard();
    if (current.name === "inbox") return viewInbox(current.id);
    if (current.name === "inventory") return viewInventory(current.id);
    if (current.name === "quotes") return viewQuote(current.id);
    if (current.name === "pipeline") return viewPipeline();
    if (current.name === "calendar") return viewCalendar();
    return viewSettings();
  }

  function viewDashboard() {
    const counts = {};
    STAGES.forEach(function (stage) { counts[stage.id] = 0; });
    state.leads.forEach(function (lead) { counts[lead.stage] = (counts[lead.stage] || 0) + 1; });
    const pending = state.leads.filter(function (lead) {
      return state.quotes[lead.id] && state.quotes[lead.id].status === "pending";
    });
    const follow = state.leads.filter(followUpDue);
    const today = ymd(new Date());
    const weekEnd = ymd(addDays(new Date(), 6));
    const upcoming = state.jobs.filter(function (job) { return job.date >= today && job.date <= weekEnd; })
      .sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    const kpis = [
      ["#pipeline", counts.new, "New leads", "Stage: New lead"],
      ["#pipeline", counts.survey, "Surveys underway", "Stage: Survey in progress"],
      ["#quotes", pending.length, "Waiting for approval", "Quote status, not a pipeline column"],
      ["#inbox", follow.length, "Follow-ups due", "Sent, unanswered, older than " + state.settings.followUpDays + " days"],
      ["#calendar", counts.booked, "Booked ahead", "Stage: Booked"],
      ["#quotes", money(pipelineValue()), "Sample pipeline", "Pending, approved, sent, and booked totals"]
    ];
    function linkList(leads, emptyText, hrefFor) {
      if (!leads.length) return '<p class="muted">'+ esc(emptyText) + "</p>";
      return '<ul class="list">' + leads.map(function (lead) {
        const resolved = state.quotes[lead.id] ? resolveQuote(lead) : null;
        const extra = resolved ? " · " + money(resolved.price.total) : "";
        return '<li><a href="' + hrefFor(lead) + '">' + esc(lead.name) + "</a><div class='small muted'>" +
          esc(channelLabel(lead.channel)) + extra + "</div></li>";
      }).join("") + "</ul>";
    }
    return '<div class="kpis">' + kpis.map(function (kpi) {
      return '<a class="kpi" href="' + kpi[0] + '"><p class="n nums">' + esc(String(kpi[1])) + '</p><p class="l">' +
        esc(kpi[2]) + '</p><p class="small muted">' + esc(kpi[3]) + "</p></a>";
    }).join("") + "</div>" +
      '<div class="panels">' +
        '<section class="panel"><h2>Needs your approval</h2>' + linkList(pending, "No quote is waiting.", function (lead) { return "#quotes/" + lead.id; }) + "</section>" +
        '<section class="panel"><h2>Follow-ups to send</h2>' + linkList(follow, "No unanswered quote is past the follow-up window.", function (lead) { return "#inbox/" + lead.id; }) + "</section>" +
        '<section class="panel"><h2>This week on the calendar</h2>' + (upcoming.length ? '<ul class="list">' + upcoming.map(function (job) {
          const lead = leadById(job.leadId);
          return '<li><a href="#calendar">' + esc(formatDay(job.date)) + " · " + esc(job.time) + " · " + esc(job.title) +
            "</a><div class='small muted'>" + esc(lead ? lead.name : "") + "</div></li>";
        }).join("") + "</ul>" : '<p class="muted">Nothing scheduled in the next 7 days.</p>') + "</section>" +
        '<section class="panel"><h2>Recent threads</h2>' + linkList(threads().slice(0, 5), "No leads yet.", function (lead) { return "#inbox/" + lead.id; }) + "</section>" +
      "</div>";
  }

  function pipelineValue() {
    let sum = 0;
    state.leads.forEach(function (lead) {
      const quote = state.quotes[lead.id];
      if (!quote || ["pending", "approved", "sent", "booked"].indexOf(quote.status) === -1) return;
      sum += resolveQuote(lead).price.total || 0;
    });
    return sum;
  }

  function viewInbox(id) {
    const query = ui.query.trim().toLowerCase();
    const rows = threads().filter(function (lead) {
      if (ui.filter === "unread" && !lead.unread) return false;
      if (ui.filter === "approval") {
        const quote = state.quotes[lead.id];
        if (!quote || quote.status !== "pending") return false;
      }
      if (ui.filter === "follow" && !followUpDue(lead)) return false;
      if (!query) return true;
      return (lead.name + " " + lead.origin + " " + lead.phone).toLowerCase().indexOf(query) !== -1;
    });
    const filters = [
      ["all", "All"],
      ["unread", "Unread"],
      ["approval", "Needs approval"],
      ["follow", "Follow-up"]
    ].map(function (filter) {
      return '<button class="btn btn-ghost" type="button" data-action="filter" data-filter="' + filter[0] + '" aria-pressed="' +
        (ui.filter === filter[0] ? "true" : "false") + '">' + filter[1] + "</button>";
    }).join("");
    const list = '<div class="thread-list"><label>Search leads<input id="inbox-search" data-keep="inbox-search" value="' + esc(ui.query) + '" type="search"></label>' +
      '<div class="filters" role="group" aria-label="Filter leads">' + filters + "</div>" +
      '<button class="btn btn-primary" type="button" data-action="new-lead">New lead</button>' +
      (rows.length ? rows.map(function (lead) {
        const messages = messagesOf(lead.id);
        const last = messages[messages.length - 1];
        const preview = last ? last.text : "No messages";
        return '<a class="thread-link' + (lead.unread ? " unread" : "") + '" href="#inbox/' + esc(lead.id) + '"' +
          (lead.id === id ? ' aria-current="true"' : "") + '><span class="row"><span class="name">' + esc(lead.name) +
          '</span><time>' + esc(formatWhen(last ? last.at : lead.createdAt)) + '</time></span><span class="row"><span class="pill">' +
          esc(channelLabel(lead.channel)) + '</span><span class="pill">' + esc(stageLabel(lead.stage)) +
          '</span></span><span class="preview-text">' + esc(preview) + "</span></a>";
      }).join("") : '<p class="muted">No leads match.</p>') + "</div>";
    return '<div class="inbox' + (id ? " has-thread" : "") + '">' + list + threadPane(id) + "</div>";
  }

  function threadPane(id) {
    const lead = id ? leadById(id) : null;
    if (!lead) {
      return '<section class="thread"><h2>Choose a lead</h2><p class="muted">The queue is shared. Open a thread to read photos, the draft inventory, and replies.</p></section>';
    }
    const quote = state.quotes[lead.id];
    const resolved = lead.analyzed ? resolveQuote(lead) : null;
    let strip;
    if (!lead.analyzed) {
      strip = '<section class="draft-strip"><p>No draft yet. The photos and the message stay in the thread until you build the inventory.</p>' +
        '<div class="actions"><button class="btn btn-primary" type="button" data-action="rebuild" data-lead="' + esc(lead.id) + '">Build inventory from this chat</button></div></section>';
    } else {
      const price = resolved.price;
      const status = quote ? quote.status : "not started";
      strip = '<section class="draft-strip" aria-label="Draft inventory"><p><strong class="nums">' + resolved.rec.totals.cuft +
        " cu ft</strong> · about " + resolved.rec.totals.lbs.toLocaleString("en-US") + " lb · " + resolved.crew +
        " movers · " + esc(resolved.truck.name) + " · " + resolved.hours + " h · " +
        (resolved.mode === "flat" ? "binding " : "hourly ") + "<strong class='nums'>" + money(price.total) + "</strong></p>" +
        "<p class='small'>Office-only draft. Quote status: " + esc(status) + ". " +
        (quote && quote.locked ? "The sent figure is locked." : "Not sent.") + "</p>" +
        '<div class="actions"><a class="btn btn-ghost" href="#inventory/' + esc(lead.id) + '">Edit inventory</a>' +
        '<a class="btn btn-ghost" href="#quotes/' + esc(lead.id) + '">Open quote</a>' +
        '<button class="btn btn-quiet" type="button" data-action="rebuild" data-lead="' + esc(lead.id) + '">Rebuild from this chat</button></div></section>';
    }
    const bubbles = messagesOf(lead.id).map(bubbleHtml).join("");
    const follow = quote && (quote.status === "sent" || quote.status === "booked");
    const depositBtn = quote && quote.status === "sent"
      ? '<button class="btn btn-copper" type="button" data-action="book-demo" data-lead="' + esc(lead.id) + '">Record deposit and book (customer demo)</button>'
      : "";
    return '<section class="thread"><a class="btn btn-quiet back" href="#inbox">Back to queue</a>' +
      '<header class="thread-head"><div><h2>' + esc(lead.name) + "</h2><p class='small muted'>" + esc(channelLabel(lead.channel)) +
      " · " + esc(stageLabel(lead.stage)) + " · " + esc(lead.phone) + "</p><p class='small'>" + esc(lead.origin) + " → " + esc(lead.destination) +
      (lead.requestedDate ? " · requested " + esc(formatDay(lead.requestedDate)) : "") + "</p></div></header>" +
      strip + '<div class="bubbles">' + bubbles + "</div>" +
      '<form class="composer" data-action="reply" data-lead="' + esc(lead.id) + '">' +
        '<label>Reply as ' + esc(state.settings.companyName) +
        '<textarea id="reply" data-keep="reply">' + esc(ui.reply) + "</textarea></label>" +
        '<div class="row-actions"><button class="btn btn-primary" type="submit">Send reply</button>' +
        (follow ? '<button class="btn btn-ghost" type="button" data-action="insert-follow" data-lead="' + esc(lead.id) + '">Insert follow-up draft</button>' : "") +
        depositBtn + "</div>" +
        (quote && quote.status !== "sent" && quote.status !== "booked" && quote.status !== "closed"
          ? '<p class="small muted">A deposit can be recorded after the quote is approved and sent.</p>' : "") +
      "</form></section>";
  }

  function bubbleHtml(message) {
    const who = message.role === "customer" ? "Customer" : message.role === "office" ? state.settings.companyName : "Desk — office only";
    let media = "";
    (message.attachments || []).forEach(function (attachment, index) {
      if (attachment.type === "video") {
        const frames = attachment.frames || ["stairwell"];
        const captions = attachment.captions || [attachment.caption || "Video"];
        media += '<div class="video-box" data-frames="' + esc(JSON.stringify(frames)) + '" data-captions="' + esc(JSON.stringify(captions)) + '">' +
          '<div class="video-stage">' + LoadLensScenes.frame(frames[0], captions[0], "video") + "</div>" +
          '<button class="btn btn-ghost" type="button" data-action="play-video">Play walkthrough (' + esc(attachment.duration || "0:18") + ")</button>" +
          '<p class="video-caption">' + esc(attachment.caption || "Video") + " · " + esc(attachment.filename || "") + " · sample video</p></div>";
      } else {
        media += '<figure class="shot">' + LoadLensScenes.frame(attachment.scene, attachment.caption || "Photo", "photo") +
          "<figcaption>" + esc(attachment.caption || "Photo") + " · " + esc(attachment.filename || "photo") + " · sample photo</figcaption></figure>";
      }
    });
    if (media && message.attachments.some(function (item) { return item.type !== "video"; })) {
      media = '<div class="shots">' + media + "</div>";
    }
    return '<article class="bubble ' + esc(message.role) + '"><header><span>' + esc(who) + "</span><time>" +
      esc(formatWhen(message.at)) + "</time></header><p>" + esc(message.text) + "</p>" + media + "</article>";
  }

  function leadOptions(selected) {
    return state.leads.map(function (lead) {
      return '<option value="' + esc(lead.id) + '"' + (lead.id === selected ? " selected" : "") + ">" + esc(lead.name) + "</option>";
    }).join("");
  }

function viewInventory(id) {
  const chosen = leadById(id);
    if (!chosen) return '<p class="muted">That lead is not on this desk.</p>';
    const items = itemsOf(chosen.id);
    const sum = LoadLensEstimate.totals(items);
    const rec = LoadLensEstimate.recommend(items, chosen.access, state.settings);
    const access = chosen.access;
    const rows = items.map(function (item) {
      const lineCu = Math.round(item.qty * item.cuft * 10) / 10;
      const lineLb = Math.round(item.qty * item.lbs);
      return "<tr><td data-label='Item'><input data-keep='name-" + esc(item.id) + "' data-inv='" + esc(chosen.id) + "' data-item='" + esc(item.id) +
        "' data-field='name' value='" + esc(item.name) + "'></td>" +
        "<td data-label='Room'><input data-keep='room-" + esc(item.id) + "' data-inv='" + esc(chosen.id) + "' data-item='" + esc(item.id) +
        "' data-field='room' value='" + esc(item.room) + "'></td>" +
        "<td data-label='Qty'><input data-keep='qty-" + esc(item.id) + "' data-inv='" + esc(chosen.id) + "' data-item='" + esc(item.id) +
        "' data-field='qty' type='number' min='1' step='1' value='" + esc(item.qty) + "'></td>" +
        "<td data-label='Cu ft each'><input data-keep='cuft-" + esc(item.id) + "' data-inv='" + esc(chosen.id) + "' data-item='" + esc(item.id) +
        "' data-field='cuft' type='number' min='0' step='0.5' value='" + esc(item.cuft) + "'></td>" +
        "<td data-label='Lb each'><input data-keep='lbs-" + esc(item.id) + "' data-inv='" + esc(chosen.id) + "' data-item='" + esc(item.id) +
        "' data-field='lbs' type='number' min='0' step='1' value='" + esc(item.lbs) + "'></td>" +
        "<td data-label='Line cu ft' class='nums'>" + lineCu + "</td><td data-label='Line lb' class='nums'>" + lineLb.toLocaleString("en-US") + "</td>" +
        "<td data-label='Source' class='small'>" + esc((item.sources || []).join(", ")) + "</td>" +
        "<td data-label='Remove'><button class='btn btn-quiet' type='button' data-action='remove-item' data-lead='" + esc(chosen.id) +
        "' data-item='" + esc(item.id) + "'>Remove</button></td></tr>";
    }).join("");
    const check = function (key, label) {
      return '<label><input type="checkbox" data-access="' + key + '" data-lead="' + esc(chosen.id) + '"' +
        (access[key] ? " checked" : "") + "> " + label + "</label>";
    };
    return '<div class="row-actions" style="margin-bottom:12px"><label>Lead <select data-go="inventory" aria-label="Choose lead">' +
      leadOptions(chosen.id) + "</select></label>" +
      '<button class="btn btn-ghost" type="button" data-action="rebuild" data-lead="' + esc(chosen.id) + '">Rebuild from this chat</button>' +
      '<a class="btn btn-primary" href="#quotes/' + esc(chosen.id) + '">Open quote</a></div>' +
      '<div class="layout-2"><div class="stack">' +
        '<section class="math" id="inv-math"><h2>Cubic feet and weight</h2><p class="nums"><strong>' + sum.cuft +
        " cu ft</strong> from " + sum.lines + " lines, " + sum.pieces + ' pieces. <strong>' +
        sum.lbs.toLocaleString("en-US") + " lb</strong> estimated.</p>" +
        "<p class='small muted'>Line cubic feet = quantity × cubic feet. Line weight = quantity × pounds. Weight is a typical piece weight, not a scale reading.</p></section>" +
        '<fieldset class="panel"><legend>Access</legend><div class="checks">' +
          check("stairs", "Stairs") +
          '<label>Flights <input data-access-num="flights" data-lead="' + esc(chosen.id) + '" type="number" min="0" max="12" step="1" value="' + esc(access.flights || 0) + '"></label>' +
          check("longCarry", "Long carry") + check("elevator", "Elevator") + check("parking", "Parking") + check("tightTurn", "Tight stair turn") +
        "</div></fieldset>" +
        '<section class="panel"><h2>Add a row</h2><div class="add-grid">' +
          '<label>From the cube sheet <select id="add-catalog">' + catalogOptions() + '</select></label>' +
          '<label>Quantity <input id="add-qty" type="number" min="1" step="1" value="1"></label>' +
        "</div><p><button class='btn btn-ghost' type='button' data-action='add-catalog' data-lead='" + esc(chosen.id) + "'>Add from the sheet</button></p>" +
        '<div class="add-grid">' +
          '<label>Custom name <input id="custom-name"></label>' +
          '<label>Room <input id="custom-room" value="General"></label>' +
          '<label>Cu ft each <input id="custom-cuft" type="number" min="0" step="0.5" value="3"></label>' +
          '<label>Lb each <input id="custom-lbs" type="number" min="0" step="1" value="30"></label>' +
          '<label>Quantity <input id="custom-qty" type="number" min="1" step="1" value="1"></label>' +
          '<label>Specialty fee <select id="custom-fee"><option value="">None</option><option value="piano">Piano</option><option value="safe">Safe</option><option value="poolTable">Pool table</option><option value="exercise">Exercise equipment</option></select></label>' +
        "</div><p><button class='btn btn-ghost' type='button' data-action='add-custom' data-lead='" + esc(chosen.id) + "'>Add custom row</button></p></section>" +
        '<div class="table-wrap"><table class="responsive"><caption>Inventory for ' + esc(chosen.name) + "</caption><thead><tr>" +
          "<th>Item</th><th>Room</th><th>Qty</th><th>Cu ft each</th><th>Lb each</th><th>Cu ft</th><th>Lb</th><th>Source</th><th></th>" +
          "</tr></thead><tbody>" + (rows || '<tr><td colspan="9">No items yet. Build from the chat or add a row.</td></tr>') +
          "</tbody></table></div>" +
        (chosen.draftNotes && chosen.draftNotes.length ? '<section class="panel"><h2>How this draft was built</h2><ul>' +
          chosen.draftNotes.map(function (note) { return "<li>" + esc(note) + "</li>"; }).join("") + "</ul></section>" : "") +
      "</div><aside class='math'><h2>What this list implies</h2>" +
        "<p><strong>" + rec.crew + " movers.</strong></p><ul>" + rec.crewReasons.map(function (reason) { return "<li>" + esc(reason) + "</li>"; }).join("") + "</ul>" +
        "<p><strong>" + esc(rec.truck.name) + ".</strong> " + esc(rec.truckReason) + "</p>" +
        hoursList(rec) +
        '<p><a class="btn btn-primary" href="#quotes/' + esc(chosen.id) + '">Price this list</a></p></aside></div>';
  }

  function catalogOptions() {
    const groups = {};
    LoadLensEstimate.CATALOG.forEach(function (row) {
      if (!groups[row.category]) groups[row.category] = [];
      groups[row.category].push(row);
    });
    return Object.keys(groups).map(function (category) {
      return '<optgroup label="' + esc(category) + '">' + groups[category].map(function (row) {
        return '<option value="' + esc(row.id) + '">' + esc(row.name) + " · " + row.cuft + " cu ft</option>";
      }).join("") + "</optgroup>";
    }).join("");
  }

function viewQuote(id) {
  const lead = leadById(id);
  if (!lead) return "<p>No leads.</p>";
  const quote = ensureQuote(lead);
    const resolved = resolveQuote(lead);
    const locked = resolved.locked;
    const disabled = locked ? " disabled" : "";
    const lines = (resolved.price.lines || []).map(function (line) {
      return "<tr><td>" + esc(line.label) + (line.detail ? "<div class='small muted'>" + esc(line.detail) + "</div>" : "") +
        "</td><td class='nums'>" + esc(line.qty) + "</td><td class='nums'>" + money(line.unit) + "</td><td class='nums'>" + money(line.amount) + "</td></tr>";
    }).join("");
    const crewOptions = [2, 3, 4, 5, 6].map(function (crew) {
      const rate = state.settings.rates[crew];
      return '<option value="' + crew + '"' + (Number(resolved.crew) === crew ? " selected" : "") + ">" + crew + " movers · " + money(rate) + "/hour</option>";
    }).join("");
    const truckOptions = state.settings.trucks.map(function (truck) {
      return '<option value="' + esc(truck.id) + '"' + (truck.id === resolved.truck.id ? " selected" : "") + ">" +
        esc(truck.name) + " · " + truck.capacity + " cu ft</option>";
    }).join("");
    const extras = (quote.extras || []).map(function (extra) {
      return "<li>" + esc(extra.label) + " · " + money(extra.amount) +
        (locked ? "" : ' <button class="btn btn-quiet" type="button" data-action="remove-extra" data-lead="' + esc(lead.id) + '" data-extra="' + esc(extra.id) + '">Remove</button>') +
        "</li>";
    }).join("");
    let actions = "";
    if (quote.status === "draft") {
      actions = '<button class="btn btn-primary" type="button" data-action="submit-quote" data-lead="' + esc(lead.id) + '"' +
        (resolved.price.ready ? "" : " disabled") + ">Submit for approval</button>";
    } else if (quote.status === "pending") {
      actions = '<button class="btn btn-primary" type="button" data-action="approve-quote" data-lead="' + esc(lead.id) + '">Approve quote</button>' +
        '<button class="btn btn-ghost" type="button" data-action="return-draft" data-lead="' + esc(lead.id) + '">Return to draft</button>';
    } else if (quote.status === "approved") {
      actions = '<button class="btn btn-primary" type="button" data-action="send-quote" data-lead="' + esc(lead.id) + '">Send to customer</button>' +
        '<button class="btn btn-ghost" type="button" data-action="return-draft" data-lead="' + esc(lead.id) + '">Return to draft</button>';
    } else if (quote.status === "sent") {
      actions = '<button class="btn btn-ghost" type="button" data-action="revise-quote" data-lead="' + esc(lead.id) + '">Revise quote</button>' +
        '<a class="btn btn-primary" href="#inbox/' + esc(lead.id) + '">Open the thread</a>';
    } else {
      actions = '<a class="btn btn-primary" href="#inbox/' + esc(lead.id) + '">Open the thread</a><a class="btn btn-ghost" href="#calendar">Calendar</a>';
    }
    const followBlock = quote.status === "sent" ? '<section class="panel"><h2>Follow-up draft</h2><p class="small muted">Nothing sends until you press the button. The draft is for an unanswered quote.</p>' +
      '<label>Message <textarea id="follow-up">' + esc(quote.followUp || fillTemplate(resolved.price.total, lead.name)) + "</textarea></label>" +
      '<button class="btn btn-ghost" type="button" data-action="send-follow" data-lead="' + esc(lead.id) + '">Send follow-up in the thread</button>' +
      (quote.followUpSentAt ? '<p class="small">Last follow-up ' + esc(formatWhen(quote.followUpSentAt)) + ".</p>" : "") +
      "</section>" : "";
    return '<div class="row-actions no-print" style="margin-bottom:12px"><label>Lead <select data-go="quotes" aria-label="Choose lead">' + leadOptions(lead.id) +
      "</select></label><button class='btn btn-ghost' type='button' data-action='print'>Print / save quote</button></div>" +
      '<div class="approval-wrap no-print">' + statusBlock(quote) + '<div class="row-actions">' + actions + "</div>" +
      (quote.status === "draft" || quote.status === "pending" || quote.status === "approved"
        ? '<p class="small">Sending stays off until the quote is approved. The customer does not see this screen.</p>' : "") +
      "</section></div>" +
      '<div class="layout-2"><section class="math"><h2>Crew, truck, and hours</h2>' +
        (locked ? "<p>Locked to the sent quote. Change the inventory without changing this figure, or revise the quote.</p>" : "<p>Blank overrides follow the draft. Set a value to override it.</p>") +
        '<label>Crew <select data-quote="crew" data-lead="' + esc(lead.id) + '"' + disabled + ">" + crewOptions + "</select></label>" +
        "<ul>" + resolved.rec.crewReasons.map(function (reason) { return "<li>" + esc(reason) + "</li>"; }).join("") + "</ul>" +
        '<label>Truck <select data-quote="truck" data-lead="' + esc(lead.id) + '"' + disabled + ">" + truckOptions + "</select></label>" +
        "<p class='small'>" + esc(resolved.rec.truckReason) + (resolved.trucksNeeded > 1 ? " Extra trucks on this quote: " + (resolved.trucksNeeded - 1) + "." : "") + "</p>" +
        '<label>Hours <input data-quote="hours" data-lead="' + esc(lead.id) + '" type="number" min="0" step="0.5" value="' + esc(resolved.hours) + '"' + disabled + "></label>" +
        hoursList(resolved.rec) +
        (quote.hours != null && !locked ? "<p class='small'>You are billing " + esc(quote.hours) + " hours instead of the draft " + resolved.rec.hours.billed + ".</p>" : "") +
        (locked ? "" : '<button class="btn btn-quiet" type="button" data-action="use-rec" data-lead="' + esc(lead.id) + '">Use the draft recommendation</button>') +
        "<h3>Price type</h3><fieldset class='checks'" + (locked ? " disabled" : "") + ">" +
          '<label><input type="radio" name="mode" data-quote="mode" data-lead="' + esc(lead.id) + '" value="hourly"' + (resolved.mode === "hourly" ? " checked" : "") + disabled + "> Hourly</label>" +
          '<label><input type="radio" name="mode" data-quote="mode" data-lead="' + esc(lead.id) + '" value="flat"' + (resolved.mode === "flat" ? " checked" : "") + disabled + "> Flat / binding</label>" +
        "</fieldset>" +
        "<p class='small muted'>Binding adds " + esc(state.settings.bindingPercent) + "% to labor and extra truck time only. Specialty fees are not marked up. Deposit is " +
        esc(state.settings.depositPercent) + "% or $" + esc(state.settings.depositMinimum) + ", whichever is higher, rounded to the nearest dollar.</p>" +
        '<label>Discount $ <input data-quote="discount" data-lead="' + esc(lead.id) + '" type="number" min="0" step="1" value="' + esc(quote.discount || 0) + '"' + disabled + "></label>" +
        '<label>Note on the quote <textarea data-quote="note" data-lead="' + esc(lead.id) + '"' + disabled + ">" + esc(quote.customerNote || "") + "</textarea></label>" +
        (locked ? "" : '<div class="add-grid"><label>Extra line <input id="extra-label"></label><label>Amount <input id="extra-amount" type="number" min="0" step="0.01" value="0"></label></div>' +
          '<button class="btn btn-ghost" type="button" data-action="add-extra" data-lead="' + esc(lead.id) + '">Add line</button>') +
        (extras ? "<ul>" + extras + "</ul>" : "") +
      "</section>" +
      '<article class="sheet"><p class="eyebrow">' + esc(state.settings.companyName) + "</p><h2>Quote " + esc(quote.number) + "</h2>" +
        "<p>Prepared for " + esc(lead.name) + "</p><p>" + esc(lead.origin) + " → " + esc(lead.destination) + "</p>" +
        "<p class='small muted'>" + (quote.status === "sent" || quote.status === "booked" || quote.status === "closed"
          ? "Sent " + esc(formatWhen(quote.sentAt)) + "."
          : "Sample document — not sent until you approve it.") + "</p>" +
        '<table><caption>Line items</caption><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>' +
        (lines || "<tr><td colspan='4'>Add inventory before this quote has a total.</td></tr>") +
        "</tbody></table>" +
        '<p class="total-line"><span>' + (resolved.mode === "flat" ? "Binding total" : "Hourly total") + "</span><span class='nums'>" + money(resolved.price.total) + "</span></p>" +
        '<p class="total-line"><span>Deposit to book</span><span class="nums">' + money(resolved.price.deposit) + "</span></p>" +
        (quote.depositPaid ? "<p>Deposit recorded: " + money(quote.depositPaid) + " (demo, not a charge).</p>" : "") +
        "<p class='small'>" + esc(resolved.crew) + " movers · " + esc(resolved.truck.name) + " · " + esc(resolved.hours) + " hours · " +
        resolved.rec.totals.cuft + " cu ft · about " + resolved.rec.totals.lbs.toLocaleString("en-US") + " lb.</p>" +
        "<p class='small muted'>Hourly quotes bill the time used, with your minimum. A binding quote holds if the inventory does not change. This is a sample document.</p>" +
      "</article></div>" + followBlock;
  }

  function viewPipeline() {
    const columns = STAGES.map(function (stage) {
      const cards = state.leads.filter(function (lead) { return lead.stage === stage.id; }).map(function (lead) {
        const quote = state.quotes[lead.id];
        const total = quote && (quote.locked || quote.status !== "draft") ? money(resolveQuote(lead).price.total) : "";
        const cu = lead.analyzed ? LoadLensEstimate.totals(itemsOf(lead.id)).cuft + " cu ft" : "No inventory yet";
        return '<article class="card-lead"><div class="row"><strong>' + esc(lead.name) + '</strong>' +
          '<button class="btn btn-quiet drag" type="button" draggable="true" data-lead="' + esc(lead.id) + '" aria-label="Drag ' + esc(lead.name) + ' to another stage">Drag</button></div>' +
          '<p class="small muted">' + esc(channelLabel(lead.channel)) + " · " + esc(cu) + (total ? " · " + total : "") + "</p>" +
          '<p class="small">' + esc(lead.origin) + "</p>" +
          '<label class="small">Stage <select data-move="' + esc(lead.id) + '" aria-label="Stage for ' + esc(lead.name) + '">' +
            STAGES.map(function (option) {
              return '<option value="' + option.id + '"' + (option.id === lead.stage ? " selected" : "") + ">" + option.label + "</option>";
            }).join("") +
          "</select></label>" +
          '<a href="#inbox/' + esc(lead.id) + '">Open thread</a></article>';
      }).join("");
      return '<section class="column" data-stage-drop="' + stage.id + '" aria-labelledby="stage-' + stage.id + '"><h2 id="stage-' + stage.id + '">' +
        stage.label + " <span>" + state.leads.filter(function (lead) { return lead.stage === stage.id; }).length + "</span></h2>" +
        cards + "</section>";
    }).join("");
    return '<p class="small muted">Drag the Drag handle to another column, or use the stage menu. Moving a card does not send a quote. Dropping a card on Booked adds a calendar job if one is missing.</p><div class="board">' + columns + "</div>";
  }

  function viewCalendar() {
    if (!ui.month) ui.month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    if (!ui.selectedDate) ui.selectedDate = ymd(new Date());
    const year = ui.month.getFullYear();
    const month = ui.month.getMonth();
    const first = new Date(year, month, 1);
    const days = new Date(year, month + 1, 0).getDate();
    const pad = first.getDay();
    const label = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    let cells = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(function (dow) {
      return '<div class="dow">' + dow + "</div>";
    }).join("");
    for (let i = 0; i < pad; i += 1) cells += '<div></div>';
    for (let day = 1; day <= days; day += 1) {
      const date = ymd(new Date(year, month, day));
      const jobs = state.jobs.filter(function (job) { return job.date === date; });
      const today = date === ymd(new Date()) ? ' aria-current="date"' : "";
      const pressed = date === ui.selectedDate ? ' aria-pressed="true"' : ' aria-pressed="false"';
      const chips = jobs.slice(0, 2).map(function (job) {
        return '<span class="chip ' + (job.kind === "survey" ? "survey" : "") + '">' + esc(job.time) + " " + esc(job.title) + "</span>";
      }).join("");
      cells += '<button class="day" type="button" data-action="pick-day" data-date="' + date + '"' + today + pressed +
        ' aria-label="' + esc(formatDay(date)) + ", " + jobs.length + ' jobs"><span class="n">' + day + "</span>" + chips + "</button>";
    }
    const selectedJobs = state.jobs.filter(function (job) { return job.date === ui.selectedDate; });
    const detail = selectedJobs.length ? selectedJobs.map(function (job) {
      const lead = leadById(job.leadId);
      return '<article class="card-lead"><h3>' + esc(job.title) + "</h3><p>" + esc(job.time) + " · " + esc(job.kind) + "</p>" +
        (lead ? '<p><a href="#inbox/' + esc(lead.id) + '">' + esc(lead.name) + "</a> · <a href='#quotes/" + esc(lead.id) + "'>Quote</a></p>" : "") +
        '<button class="btn btn-quiet" type="button" data-action="remove-job" data-job="' + esc(job.id) + '">Remove from calendar</button></article>';
    }).join("") : '<p class="muted">Nothing scheduled.</p>';
    return '<div class="layout-2"><section><div class="cal-head"><button class="btn btn-ghost" type="button" data-action="month" data-dir="-1">Previous month</button>' +
      "<h2>" + esc(label) + '</h2><button class="btn btn-ghost" type="button" data-action="month" data-dir="1">Next month</button></div>' +
      '<div class="cal-grid">' + cells + "</div></section>" +
      '<aside class="panel"><h2>' + esc(formatDay(ui.selectedDate)) + "</h2>" + detail + "</aside></div>";
  }

  function viewSettings() {
    const settings = state.settings;
    function rateFields(map, prefix, label) {
      return [2, 3, 4, 5, 6].map(function (crew) {
        return '<label>' + crew + " " + label + ' <input id="' + prefix + crew + '" type="number" min="0" step="1" value="' + esc(map[crew]) + '"></label>';
      }).join("");
    }
    const trucks = settings.trucks.map(function (truck, index) {
      return '<label>' + esc(truck.name) + ' capacity (cu ft) <input id="truck-cap-' + index + '" type="number" min="1" step="1" value="' + esc(truck.capacity) + '"></label>' +
        '<label>Name <input id="truck-name-' + index + '" value="' + esc(truck.name) + '"></label>';
    }).join("");
    const rules = LoadLensEstimate.RULES.map(function (rule) { return "<li>" + esc(rule) + "</li>"; }).join("");
    return '<form id="settings-form" class="stack"><div id="settings-errors" class="form-errors" hidden tabindex="-1"></div>' +
      '<section class="panel"><h2>Company</h2><div class="settings-grid">' +
        field("companyName", "Company name", settings.companyName, "text") +
        field("ownerName", "Your name", settings.ownerName, "text") +
        field("city", "City", settings.city, "text") +
        field("phone", "Phone", settings.phone, "tel") +
        field("email", "Email", settings.email, "email") +
        field("trucksOwned", "Trucks", settings.trucksOwned, "number") +
      "</div></section>" +
      '<section class="panel"><h2>Hourly rates</h2><p class="small muted">Rate for the crew and one truck, per hour. Sample numbers.</p><div class="settings-grid">' +
        rateFields(settings.rates, "rate-", "movers, $ / hour") +
        field("extraTruckHourly", "Extra truck, $ / hour", settings.extraTruckHourly, "number") +
        field("minimumHours", "Minimum hours", settings.minimumHours, "number") +
        field("travelHours", "Travel hours", settings.travelHours, "number") +
      "</div></section>" +
      '<section class="panel"><h2>Trucks</h2><div class="settings-grid">' + trucks + "</div></section>" +
      '<section class="panel"><h2>Specialty fees</h2><div class="settings-grid">' +
        field("fee-piano", "Piano, $", settings.fees.piano, "number") +
        field("fee-safe", "Safe, $", settings.fees.safe, "number") +
        field("fee-poolTable", "Pool table, $", settings.fees.poolTable, "number") +
        field("fee-exercise", "Exercise equipment, $", settings.fees.exercise, "number") +
      "</div></section>" +
      '<section class="panel"><h2>Deposit and binding</h2><div class="settings-grid">' +
        field("depositPercent", "Deposit percent", settings.depositPercent, "number") +
        field("depositMinimum", "Deposit minimum $", settings.depositMinimum, "number") +
        field("bindingPercent", "Binding cushion percent", settings.bindingPercent, "number") +
        field("taxPercent", "Tax percent", settings.taxPercent, "number") +
        field("followUpDays", "Follow up after days", settings.followUpDays, "number") +
      "</div><label class='wide'>Follow-up template <span class='hint'>Use {name}, {company}, and {total}.</span>" +
        '<textarea id="followUpTemplate">' + esc(settings.followUpTemplate) + "</textarea></label></section>" +
      '<section class="panel"><h2>Planning speeds</h2><p class="small muted">Cubic feet per hour for the crew, load and unload of a local job. Access time is added on top.</p><div class="settings-grid">' +
        rateFields(settings.handlingRate, "handle-", "movers, cu ft / hour") +
        field("hoursPerFlight", "Hours per flight", settings.hoursPerFlight, "number") +
        field("longCarryHours", "Long carry hours", settings.longCarryHours, "number") +
        field("elevatorHours", "Elevator hours", settings.elevatorHours, "number") +
        field("parkingHours", "Parking hours", settings.parkingHours, "number") +
        field("tightTurnHours", "Tight turn hours", settings.tightTurnHours, "number") +
        field("crewCuft3", "3 movers from cu ft", settings.crewCuft[3], "number") +
        field("crewCuft4", "4 movers from cu ft", settings.crewCuft[4], "number") +
        field("crewLbs3", "3 movers from lb", settings.crewLbs[3], "number") +
        field("crewLbs4", "4 movers from lb", settings.crewLbs[4], "number") +
      "</div></section>" +
      '<p class="small muted">Saving recalculates drafts. Quotes already sent keep the locked figure.</p>' +
      '<p><button class="btn btn-primary" type="submit">Save rates</button></p></form>' +
      '<section class="panel"><h2>How drafts are built</h2><ol>' + rules + "</ol></section>" +
      '<section class="panel"><h2>Reset</h2><p>Puts the original sample company back and removes leads you added on this browser. The marketing-page waitlist is kept.</p>' +
        '<button class="btn btn-danger" type="button" data-action="reset">Reset sample data</button></section>';
  }

  function field(id, label, value, type) {
    const step = type === "number" ? ' step="any"' : "";
    return '<label>' + esc(label) + ' <input id="' + id + '" type="' + type + '" value="' + esc(value) + '"' + step + "></label>";
  }

  function readSettings() {
    function num(id) { return Number(document.getElementById(id).value); }
    const settings = state.settings;
    const next = Object.assign({}, settings, {
      companyName: document.getElementById("companyName").value.trim(),
      ownerName: document.getElementById("ownerName").value.trim(),
      city: document.getElementById("city").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      email: document.getElementById("email").value.trim(),
      trucksOwned: num("trucksOwned"),
      extraTruckHourly: num("extraTruckHourly"),
      minimumHours: num("minimumHours"),
      travelHours: num("travelHours"),
      hoursPerFlight: num("hoursPerFlight"),
      longCarryHours: num("longCarryHours"),
      elevatorHours: num("elevatorHours"),
      parkingHours: num("parkingHours"),
      tightTurnHours: num("tightTurnHours"),
      depositPercent: num("depositPercent"),
      depositMinimum: num("depositMinimum"),
      bindingPercent: num("bindingPercent"),
      taxPercent: num("taxPercent"),
      followUpDays: num("followUpDays"),
      followUpTemplate: document.getElementById("followUpTemplate").value,
      rates: {},
      handlingRate: {},
      fees: {
        piano: num("fee-piano"),
        safe: num("fee-safe"),
        poolTable: num("fee-poolTable"),
        exercise: num("fee-exercise")
      },
      crewCuft: { 3: num("crewCuft3"), 4: num("crewCuft4") },
      crewLbs: { 3: num("crewLbs3"), 4: num("crewLbs4") },
      trucks: settings.trucks.map(function (truck, index) {
        return {
          id: truck.id,
          name: document.getElementById("truck-name-" + index).value.trim() || truck.name,
          capacity: num("truck-cap-" + index)
        };
      })
    });
    [2, 3, 4, 5, 6].forEach(function (crew) {
      next.rates[crew] = num("rate-" + crew);
      next.handlingRate[crew] = num("handle-" + crew);
    });
    return next;
  }

  function settingsErrors(next) {
    const errors = [];
    if (next.companyName.length < 2) errors.push("Enter a company name.");
    if (next.ownerName.length < 2) errors.push("Enter your name.");
    [2, 3, 4, 5, 6].forEach(function (crew) {
      if (!(next.rates[crew] > 0)) errors.push("Hourly rate for " + crew + " movers must be above zero.");
      if (!(next.handlingRate[crew] > 0)) errors.push("Planning speed for " + crew + " movers must be above zero.");
    });
    next.trucks.forEach(function (truck) {
      if (!(truck.capacity > 0)) errors.push(truck.name + " needs a capacity above zero.");
    });
    ["depositPercent", "bindingPercent", "taxPercent"].forEach(function (key) {
      if (next[key] < 0 || next[key] > 100) errors.push("Percents must be from 0 to 100.");
    });
    if (next.minimumHours < 0 || next.travelHours < 0) errors.push("Hours cannot be negative.");
    if (next.depositMinimum < 0) errors.push("Deposit minimum cannot be negative.");
    if (next.followUpDays < 0 || next.followUpDays > 60) errors.push("Follow-up days must be from 0 to 60.");
    return errors;
  }

  function onClick(event) {
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const leadId = actionEl.dataset.lead;
    if (action === "menu") {
      ui.menu = !ui.menu;
      requestRender();
      return;
    }
    if (action === "reset") { resetDesk(); return; }
    if (action === "filter") {
      ui.filter = actionEl.dataset.filter;
      requestRender();
      return;
    }
    if (action === "new-lead") { openLeadDialog(); return; }
    if (action === "rebuild") { rebuild(leadId); return; }
    if (action === "play-video") { playVideo(actionEl); return; }
    if (action === "insert-follow") { insertFollow(leadId); return; }
    if (action === "book-demo") { bookDemo(leadId); return; }
    if (action === "remove-item") { removeItem(leadId, actionEl.dataset.item); return; }
    if (action === "add-catalog") { addCatalog(leadId); return; }
    if (action === "add-custom") { addCustom(leadId); return; }
    if (action === "submit-quote") { setStatus(leadId, "pending"); return; }
    if (action === "approve-quote") { setStatus(leadId, "approved"); return; }
    if (action === "return-draft") { setStatus(leadId, "draft"); return; }
    if (action === "send-quote") { sendQuote(leadId); return; }
    if (action === "revise-quote") { reviseQuote(leadId); return; }
    if (action === "send-follow") { sendFollow(leadId); return; }
    if (action === "add-extra") { addExtra(leadId); return; }
    if (action === "remove-extra") { removeExtra(leadId, actionEl.dataset.extra); return; }
    if (action === "use-rec") { useRecommendation(leadId); return; }
    if (action === "print") { window.print(); return; }
    if (action === "pick-day") {
      ui.selectedDate = actionEl.dataset.date;
      requestRender();
      return;
    }
    if (action === "month") {
      const dir = Number(actionEl.dataset.dir);
      ui.month = new Date(ui.month.getFullYear(), ui.month.getMonth() + dir, 1);
      requestRender({ focusHeading: false });
      return;
    }
    if (action === "remove-job") {
      state.jobs = state.jobs.filter(function (job) { return job.id !== actionEl.dataset.job; });
      save();
      requestRender();
      toast("Removed from the calendar.");
    }
  }

  function onChange(event) {
    const target = event.target;
    if (target.dataset.go) {
      location.hash = "#" + target.dataset.go + "/" + target.value;
      return;
    }
    if (target.dataset.move) {
      moveStage(target.dataset.move, target.value);
      return;
    }
    if (target.dataset.inv) {
      updateItem(target);
      return;
    }
    if (target.dataset.access || target.dataset.accessNum) {
      updateAccess(target);
      return;
    }
    if (target.dataset.quote) {
      updateQuoteField(target);
    }
  }

  function onInput(event) {
    const target = event.target;
    if (target.id === "inbox-search") {
      ui.query = target.value;
      requestRender();
      return;
    }
    if (target.id === "reply") ui.reply = target.value;
  }

  function onDragStart(event) {
    const handle = event.target.closest("[draggable='true'][data-lead]");
    if (!handle || !event.dataTransfer) return;
    event.dataTransfer.setData("text/plain", handle.dataset.lead);
    event.dataTransfer.effectAllowed = "move";
  }

  function onDragOver(event) {
    if (event.target.closest("[data-stage-drop]")) event.preventDefault();
  }

  function onDrop(event) {
    const column = event.target.closest("[data-stage-drop]");
    if (!column || !event.dataTransfer) return;
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    if (id) moveStage(id, column.dataset.stageDrop);
  }

  function updateItem(target) {
    const lead = leadById(target.dataset.inv);
    const item = itemsOf(lead.id).find(function (row) { return row.id === target.dataset.item; });
    if (!item) return;
    const field = target.dataset.field;
    if (field === "name" || field === "room") item[field] = target.value;
    else {
      const number = Number(target.value);
      if (!Number.isFinite(number) || number < 0) return;
      item[field] = field === "qty" ? Math.max(1, Math.round(number)) : number;
    }
    item.sources = ["Edited by you"];
    save();
    requestRender();
  }

  function updateAccess(target) {
    const lead = leadById(target.dataset.lead);
    if (!lead) return;
    if (target.dataset.accessNum) {
      lead.access.flights = Math.max(0, Number(target.value) || 0);
      if (lead.access.flights > 0) lead.access.stairs = true;
    } else {
      lead.access[target.dataset.access] = target.checked;
      if (target.dataset.access === "stairs" && !target.checked) lead.access.flights = 0;
    }
    save();
    requestRender();
  }

  function updateQuoteField(target) {
    const lead = leadById(target.dataset.lead);
    const quote = ensureQuote(lead);
    if (quote.locked) return;
    const key = target.dataset.quote;
    if (key === "crew") quote.crew = Number(target.value);
    if (key === "truck") quote.truckId = target.value;
    if (key === "hours") quote.hours = Math.max(0, Number(target.value) || 0);
    if (key === "mode") quote.mode = target.value;
    if (key === "discount") quote.discount = Math.max(0, Number(target.value) || 0);
    if (key === "note") quote.customerNote = target.value;
    save();
    requestRender();
  }

  function moveStage(id, stage) {
    const lead = leadById(id);
    if (!lead || lead.stage === stage) return;
    lead.stage = stage;
    lead.updatedAt = new Date().toISOString();
    if (stage === "booked") ensureMoveJob(lead);
    save();
    requestRender();
    toast(lead.name + " is now in " + stageLabel(stage) + ".");
  }

  function rebuild(leadId) {
    const lead = leadById(leadId);
    if (!lead) return;
    const quote = state.quotes[leadId];
    const locked = quote && quote.locked;
    ask("Rebuild the inventory?",
      locked
        ? "The list will be replaced from this thread. The price already sent stays locked."
        : "The list and the access flags will be replaced from this thread. The same words produce the same draft.",
      "Rebuild").then(function (yes) {
      if (!yes) return;
      const result = LoadLensEstimate.analyze(lead, messagesOf(lead.id), state.settings);
      state.inventories[lead.id] = result.items;
      lead.access = result.access;
      lead.draftNotes = result.notes;
      lead.preferredMode = result.preferredMode;
      lead.analyzed = true;
      if (quote && !quote.locked && quote.status === "draft") quote.mode = result.preferredMode;
      pushMessage(lead, "ai", LoadLensEstimate.aiSummary(result, state.settings));
      save();
      requestRender();
      toast("Inventory drafted from this chat.");
    });
  }

  function removeItem(leadId, itemId) {
    state.inventories[leadId] = itemsOf(leadId).filter(function (item) { return item.id !== itemId; });
    save();
    requestRender();
  }

  function addCatalog(leadId) {
    const select = document.getElementById("add-catalog");
    const qty = Math.max(1, Math.round(Number(document.getElementById("add-qty").value) || 1));
    const base = LoadLensEstimate.catalogById(select.value);
    if (!base) return;
    const items = itemsOf(leadId);
    const existing = items.find(function (item) { return item.catalogId === base.id && item.room === base.room; });
    if (existing) existing.qty += qty;
    else items.push({
      id: base.id + "-" + nid("row"),
      catalogId: base.id,
      name: base.name,
      category: base.category,
      room: base.room,
      qty: qty,
      cuft: base.cuft,
      lbs: base.lbs,
      specialty: !!base.specialty,
      feeKey: base.feeKey || null,
      sources: ["Added by you"]
    });
    const lead = leadById(leadId);
    lead.analyzed = true;
    save();
    requestRender();
    toast("Added " + base.name + ".");
  }

  function addCustom(leadId) {
    const name = document.getElementById("custom-name").value.trim();
    if (name.length < 2) { toast("Name the custom row."); return; }
    const feeKey = document.getElementById("custom-fee").value || null;
    itemsOf(leadId).push({
      id: nid("custom"),
      catalogId: null,
      name: name,
      category: feeKey ? "Specialty" : "Custom",
      room: document.getElementById("custom-room").value.trim() || "General",
      qty: Math.max(1, Math.round(Number(document.getElementById("custom-qty").value) || 1)),
      cuft: Math.max(0, Number(document.getElementById("custom-cuft").value) || 0),
      lbs: Math.max(0, Number(document.getElementById("custom-lbs").value) || 0),
      specialty: !!feeKey,
      feeKey: feeKey,
      sources: ["Added by you"]
    });
    leadById(leadId).analyzed = true;
    save();
    requestRender();
    toast("Custom row added.");
  }

  function setStatus(leadId, status) {
    const lead = leadById(leadId);
    const quote = ensureQuote(lead);
    const resolved = resolveQuote(lead);
    if (status === "pending" && !resolved.price.ready) {
      toast("Add inventory and hours before submitting.");
      return;
    }
    quote.status = status;
    const now = new Date().toISOString();
    if (status === "pending") quote.submittedAt = now;
    if (status === "approved") quote.approvedAt = now;
    if (status === "draft") {
      quote.submittedAt = null;
      quote.approvedAt = null;
    }
    save();
    requestRender();
    if (status === "pending") toast("Waiting for approval. Nothing was sent.");
    if (status === "approved") toast("Approved. It has not been sent.");
    if (status === "draft") toast("Back to draft.");
  }

  function sendQuote(leadId) {
    const lead = leadById(leadId);
    const quote = state.quotes[leadId];
    if (!quote || quote.status !== "approved") {
      toast("Approve the quote before sending it.");
      return;
    }
    const resolved = resolveQuote(lead);
    if (!resolved.price.ready) { toast("This quote has no total yet."); return; }
    quote.locked = snapshot(resolved);
    quote.crew = resolved.crew;
    quote.truckId = resolved.truck.id;
    quote.hours = resolved.hours;
    quote.status = "sent";
    quote.sentAt = new Date().toISOString();
    quote.followUp = fillTemplate(quote.locked.total, lead.name);
    lead.stage = "quoted";
    pushMessage(lead, "office", customerBlurb(lead, quote, quote.locked));
    pushMessage(lead, "ai", "Approved by " + state.settings.ownerName + " before it was sent. Office-only note.");
    save();
    location.hash = "#inbox/" + lead.id;
    toast("Quote sent in the sample thread.");
  }

  function reviseQuote(leadId) {
    const lead = leadById(leadId);
    const quote = state.quotes[leadId];
    ask("Revise this quote?", "The customer already has " + quote.number + ". Revising unlocks the figure and moves the lead back to Survey in progress.", "Revise").then(function (yes) {
      if (!yes) return;
      quote.locked = null;
      quote.status = "draft";
      quote.sentAt = null;
      quote.approvedAt = null;
      quote.submittedAt = null;
      lead.stage = "survey";
      save();
      requestRender();
      toast("Quote unlocked. It is a draft again.");
    });
  }

  function sendFollow(leadId) {
    const lead = leadById(leadId);
    const quote = state.quotes[leadId];
    const box = document.getElementById("follow-up");
    const text = (box ? box.value : quote.followUp).trim();
    if (!text) { toast("Write the follow-up first."); return; }
    quote.followUp = text;
    quote.followUpSentAt = new Date().toISOString();
    pushMessage(lead, "office", text);
    save();
    requestRender();
    toast("Follow-up sent in the sample thread.");
  }

  function addExtra(leadId) {
    const quote = ensureQuote(leadById(leadId));
    if (quote.locked) return;
    const label = document.getElementById("extra-label").value.trim();
    const amount = Number(document.getElementById("extra-amount").value);
    if (label.length < 2 || !Number.isFinite(amount)) { toast("Name the line and enter an amount."); return; }
    quote.extras.push({ id: nid("x"), label: label, amount: amount });
    save();
    requestRender();
  }

  function removeExtra(leadId, extraId) {
    const quote = state.quotes[leadId];
    if (!quote || quote.locked) return;
    quote.extras = quote.extras.filter(function (extra) { return extra.id !== extraId; });
    save();
    requestRender();
  }

  function useRecommendation(leadId) {
    const quote = ensureQuote(leadById(leadId));
    if (quote.locked) return;
    quote.crew = null;
    quote.truckId = null;
    quote.hours = null;
    save();
    requestRender();
    toast("Using the draft crew, truck, and hours.");
  }

  function insertFollow(leadId) {
    const lead = leadById(leadId);
    const quote = state.quotes[leadId];
    const total = quote && quote.locked ? quote.locked.total : resolveQuote(lead).price.total;
    ui.reply = quote && quote.followUp ? quote.followUp : fillTemplate(total, lead.name);
    const box = document.getElementById("reply");
    if (box) {
      box.value = ui.reply;
      box.focus();
    }
  }

  function bookDemo(leadId) {
    const lead = leadById(leadId);
    const quote = state.quotes[leadId];
    if (!quote || quote.status !== "sent" || !quote.locked) {
      toast("Send an approved quote before recording a deposit.");
      return;
    }
    quote.status = "booked";
    quote.bookedAt = new Date().toISOString();
    quote.depositPaid = quote.locked.deposit;
    lead.stage = "booked";
    if (!lead.moveDate) lead.moveDate = lead.requestedDate || ymd(addDays(new Date(), 7));
    ensureMoveJob(lead);
    pushMessage(lead, "customer", "I'll take it. Paying the deposit of " + money(quote.depositPaid) + ".");
    pushMessage(lead, "ai", "Deposit recorded in this demo. No card was charged. The job is on the calendar.");
    save();
    requestRender();
    toast("Booked. Deposit recorded in the demo only.");
  }

  function playVideo(button) {
    const box = button.closest(".video-box");
    if (!box) return;
    const frames = JSON.parse(box.dataset.frames || "[]");
    const captions = JSON.parse(box.dataset.captions || "[]");
    const stage = box.querySelector(".video-stage");
    const caption = box.querySelector(".video-caption");
    if (!frames.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function show(index) {
      stage.innerHTML = LoadLensScenes.frame(frames[index], captions[index] || "Frame", "video");
      caption.textContent = (captions[index] || "Frame") + " (" + (index + 1) + " of " + frames.length + ")";
    }
    if (reduce) {
      show(frames.length - 1);
      caption.textContent = captions.join(" · ");
      return;
    }
    let index = 0;
    show(0);
    const timer = window.setInterval(function () {
      index += 1;
      if (index >= frames.length) {
        window.clearInterval(timer);
        button.textContent = "Play again";
        return;
      }
      show(index);
    }, 700);
  }

  function openLeadDialog() {
    const dlg = document.createElement("dialog");
    dlg.className = "modal";
    dlg.innerHTML = '<form><div class="dialog-body"><h2>New lead</h2><p>Log a message that just came in. It stays on this browser.</p>' +
      '<label>Name <input name="name" required></label>' +
      '<label>Channel <select name="channel"><option value="whatsapp">WhatsApp</option><option value="text">Text</option><option value="web">Web chat</option></select></label>' +
      '<label>Phone <input name="phone"></label>' +
      '<label>From <input name="origin"></label>' +
      '<label>To <input name="destination"></label>' +
      '<label>Requested date <input name="requestedDate" type="date"></label>' +
      '<label>Their message <textarea name="text" required></textarea></label>' +
      '<p class="field-error" id="lead-error"></p>' +
      '<menu><button class="btn btn-ghost" type="button" value="cancel">Cancel</button><button class="btn btn-primary" type="submit">Add lead</button></menu></div></form>';
    document.body.appendChild(dlg);
    dlg.showModal();
    dlg.querySelector("button[value='cancel']").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("close", function () { dlg.remove(); });
    dlg.querySelector("form").addEventListener("submit", function (event) {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.target).entries());
      const error = dlg.querySelector("#lead-error");
      if (!data.name || data.name.trim().length < 2 || !data.text || data.text.trim().length < 2) {
        error.textContent = "Enter a name and the message.";
        return;
      }
      const id = nid("lead");
      const now = new Date().toISOString();
      state.leads.unshift({
        id: id,
        name: data.name.trim(),
        phone: (data.phone || "").trim(),
        email: "",
        channel: data.channel,
        stage: "new",
        origin: (data.origin || "").trim() || "Not set",
        destination: (data.destination || "").trim() || "Not set",
        requestedDate: data.requestedDate || "",
        moveDate: "",
        createdAt: now,
        updatedAt: now,
        analyzed: false,
        access: LoadLensEstimate.blankAccess(),
        draftNotes: [],
        preferredMode: "hourly",
        unread: false,
        sample: false
      });
      state.messages[id] = [{ id: id + "-1", role: "customer", at: now, text: data.text.trim(), attachments: [] }];
      state.inventories[id] = [];
      save();
      dlg.close();
      location.hash = "#inbox/" + id;
      toast("Lead added. Build the inventory when the message is enough to price.");
    });
  }

  function resetDesk() {
    ask("Reset sample data?", "Replace the desk on this browser with the original sample company. Leads you added will be removed. The waitlist on the marketing page is kept.", "Reset").then(function (yes) {
      if (!yes) return;
      try {
        state = hydrate(LoadLensStore.reset());
        storageError = false;
      } catch (err) {
        state = hydrate(LoadLensSeed.create(new Date()));
        storageError = true;
      }
      ui.query = "";
      ui.reply = "";
      requestRender({ focusHeading: true });
      toast("Sample data restored.");
    });
  }

  document.addEventListener("submit", function (event) {
    const form = event.target;
    if (form && form.dataset && form.dataset.action === "reply") {
      event.preventDefault();
      const lead = leadById(form.dataset.lead);
      const text = (document.getElementById("reply").value || "").trim();
      if (!text) { toast("Write a reply first."); return; }
      pushMessage(lead, "office", text);
      ui.reply = "";
      save();
      requestRender();
      toast("Reply saved in the sample thread.");
      return;
    }
    if (form && form.id === "settings-form") {
      event.preventDefault();
      const next = readSettings();
      const errors = settingsErrors(next);
      const box = document.getElementById("settings-errors");
      if (errors.length) {
        box.hidden = false;
        box.innerHTML = "<strong>Check the rate card.</strong><ul>" + errors.map(function (error) {
          return "<li>" + esc(error) + "</li>";
        }).join("") + "</ul>";
        box.focus();
        return;
      }
      state.settings = next;
      save();
      box.hidden = true;
      toast("Rates saved. Draft quotes use them. Sent quotes stay locked.");
      requestRender();
    }
  });

  const loaded = LoadLensStore.load();
  state = hydrate(loaded || LoadLensSeed.create(new Date()));
  if (!loaded) {
    try { LoadLensStore.save(state); } catch (err) { storageError = true; }
  }
  ui.month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  ui.selectedDate = ymd(new Date());
  window.addEventListener("hashchange", function () {
    ui.menu = false;
    requestRender({ focusHeading: true });
  });
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("input", onInput);
  document.addEventListener("dragstart", onDragStart);
  document.addEventListener("dragover", onDragOver);
  document.addEventListener("drop", onDrop);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && ui.menu) {
      ui.menu = false;
      requestRender();
    }
  });
  requestRender();
})();
