/* Sample company: Northline Moving, a fictional 6-truck mover in Portland.
   Every lead is invented. Rebuilds use the same estimate rules as a typed-in lead. */
(function (root, factory) {
  const api = factory(root.LoadLensEstimate);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LoadLensSeed = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Estimate) {
  if (!Estimate) throw new Error("Load estimate.js before seed.js");

  function ymd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function at(base, dayOffset, hour, minute) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hour, minute, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    return d.toISOString();
  }

  function day(base, offset) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    d.setDate(d.getDate() + offset);
    return ymd(d);
  }

  function nextMonthDay(base, monthIndex, dateNum) {
    const today = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    const target = new Date(base.getFullYear(), monthIndex, dateNum);
    if (target < today) target.setFullYear(target.getFullYear() + 1);
    return ymd(target);
  }

  function firstSaturdayInMay(base) {
    let year = base.getFullYear();
    const today = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    let first = new Date(year, 4, 1);
    if (first < today) {
      year += 1;
      first = new Date(year, 4, 1);
    }
    const offset = (6 - first.getDay() + 7) % 7;
    first.setDate(1 + offset);
    return ymd(first);
  }

  function msg(id, role, when, text, attachments) {
    return { id: id, role: role, at: when, text: text || "", attachments: attachments || [] };
  }

  function photo(scene, filename, caption) {
    return { type: "photo", scene: scene, filename: filename, caption: caption };
  }

  function stairVideo() {
    return {
      type: "video",
      scene: "stairs",
      frames: ["hall", "stairwell", "street"],
      captions: ["Hallway outside the unit", "Stairwell with a turn", "Curb, about half a block down"],
      filename: "stairs.mp4",
      caption: "Stairs and the walk to the curb",
      duration: "0:18"
    };
  }

  function fill(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, function (_, key) {
      return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : "";
    });
  }

  function blurb(lead, quote, settings) {
    const locked = quote.locked;
    const modeLine = locked.mode === "flat"
      ? "Binding price: " + Estimate.money(locked.total) + ". This holds if the inventory does not change."
      : "Hourly: " + Estimate.money(locked.total) + " for " + locked.hours + " hours, then " + Estimate.money(locked.rate) + " per hour if it runs longer.";
    return "Quote " + quote.number + " from " + settings.companyName + ". " +
      lead.origin + " to " + lead.destination + ". " +
      locked.totals.pieces + " pieces, " + locked.totals.cuft + " cu ft, about " + locked.totals.lbs.toLocaleString("en-US") + " lb. " +
      locked.crew + " movers, " + locked.truckName + ". " + modeLine + " " +
      "Deposit to book: " + Estimate.money(locked.deposit) + ". " +
      "Reply in this thread to book. Someone at " + settings.companyName + " approved this before it was sent.";
  }

  function mayaThread(base) {
    return [
      msg("maya-1", "customer", at(base, -1, 9, 5),
        "Hi — Maya Chen. We have to be out of a 2 bedroom on SE Hawthorne by April 4. Third floor, no elevator."),
      msg("maya-2", "office", at(base, -1, 9, 12),
        "Thanks Maya. Send a photo of each room, and a short video of the stairs if you can. We'll draft the list before anyone prices it."),
      msg("maya-3", "customer", at(base, -1, 9, 40), "Living room, both bedrooms, and the kitchen.", [
        photo("living", "IMG_2381.jpg", "Living room"),
        photo("bedroom", "IMG_2384.jpg", "Primary bedroom"),
        photo("bedroom2", "IMG_2388.jpg", "Second bedroom"),
        photo("kitchen", "IMG_2390.jpg", "Kitchen")
      ]),
      msg("maya-4", "customer", at(base, -1, 9, 44), "Stairs are tight at the turn.", [stairVideo()]),
      msg("maya-5", "customer", at(base, -1, 9, 51),
        "Street parking only. The truck will sit about half a block down. We have a lot of books. No piano — that was the neighbor's.")
    ];
  }

  function create(now) {
    const base = now ? new Date(now) : new Date();
    const settings = Estimate.defaultSettings();
    const leads = [];
    const messages = {};
    const inventories = {};
    const quotes = {};
    const jobs = [];

    function add(spec) {
      const lead = {
        id: spec.id,
        name: spec.name,
        phone: spec.phone,
        email: spec.email,
        channel: spec.channel,
        stage: spec.stage,
        origin: spec.origin,
        destination: spec.destination,
        requestedDate: spec.requestedDate || "",
        moveDate: spec.moveDate || "",
        createdAt: spec.createdAt,
        updatedAt: spec.updatedAt,
        analyzed: false,
        access: Estimate.blankAccess(),
        draftNotes: [],
        preferredMode: "hourly",
        unread: !!spec.unread,
        sample: true
      };
      const thread = spec.messages.slice();
      if (spec.analyze) {
        const result = Estimate.analyze(lead, thread, settings);
        inventories[lead.id] = result.items;
        lead.access = result.access;
        lead.draftNotes = result.notes;
        lead.preferredMode = result.preferredMode;
        lead.analyzed = true;
        thread.push(msg(spec.id + "-ai", "ai", spec.aiAt, Estimate.aiSummary(result, settings)));
        const quote = {
          number: spec.quoteNumber,
          mode: spec.mode || result.preferredMode,
          status: spec.quoteStatus,
          crew: null,
          truckId: null,
          hours: null,
          discount: 0,
          extras: [],
          customerNote: spec.customerNote || "",
          followUp: "",
          followUpSentAt: null,
          submittedAt: spec.submittedAt || null,
          approvedAt: spec.approvedAt || null,
          sentAt: spec.sentAt || null,
          bookedAt: spec.bookedAt || null,
          depositPaid: 0,
          locked: null
        };
        const lockable = spec.quoteStatus === "sent" || spec.quoteStatus === "booked" || spec.quoteStatus === "closed";
        if (lockable) {
          const mode = quote.mode;
          const priced = Estimate.price({
            crew: result.rec.crew,
            hours: result.rec.hours.billed,
            truck: result.rec.truck,
            trucksNeeded: result.rec.trucksNeeded,
            items: result.items,
            mode: mode,
            discount: 0,
            extras: [],
            settings: settings,
            ready: result.rec.ready
          });
          quote.crew = result.rec.crew;
          quote.truckId = result.rec.truck.id;
          quote.hours = result.rec.hours.billed;
          quote.locked = {
            lines: priced.lines,
            subtotal: priced.subtotal,
            tax: priced.tax,
            total: priced.total,
            deposit: priced.deposit,
            rate: priced.rate,
            mode: mode,
            crew: result.rec.crew,
            hours: result.rec.hours.billed,
            truckId: result.rec.truck.id,
            truckName: result.rec.truck.name,
            truckCapacity: result.rec.truck.capacity,
            trucksNeeded: result.rec.trucksNeeded,
            totals: result.rec.totals
          };
          quote.depositPaid = spec.paid ? quote.locked.deposit : 0;
          quote.followUp = fill(settings.followUpTemplate, {
            name: lead.name.split(" ")[0],
            company: settings.companyName,
            total: Estimate.money(quote.locked.total)
          });
          thread.push(msg(spec.id + "-sent", "office", spec.sentAt, blurb(lead, quote, settings)));
        }
        if (spec.after) spec.after(thread, quote, result);
        quotes[lead.id] = quote;
      } else {
        inventories[lead.id] = [];
      }
      messages[lead.id] = thread;
      leads.push(lead);
      if (spec.job) {
        jobs.push({
          id: "job-" + spec.id + "-" + spec.job.kind,
          leadId: spec.id,
          date: spec.job.date,
          time: spec.job.time,
          kind: spec.job.kind,
          title: spec.job.title
        });
      }
    }

    add({
      id: "priya",
      name: "Priya Shah",
      phone: "(503) 555-0142",
      email: "priya.shah.sample@example.com",
      channel: "web",
      stage: "new",
      origin: "Buckman studio, Portland",
      destination: "Lloyd District, Portland",
      requestedDate: day(base, 30),
      createdAt: at(base, 0, 8, 10),
      updatedAt: at(base, 0, 8, 12),
      unread: true,
      analyze: false,
      messages: [
        msg("priya-1", "customer", at(base, 0, 8, 12),
          "Studio in Buckman. Elevator. Hoping for a date about a month out. Photo attached.",
          [photo("studio", "studio.jpg", "Studio")])
      ]
    });

    add({
      id: "tom",
      name: "Tom Bradley",
      phone: "(503) 555-0177",
      email: "tom.bradley.sample@example.com",
      channel: "text",
      stage: "new",
      origin: "Beaverton house",
      destination: "Lake Oswego",
      requestedDate: firstSaturdayInMay(base),
      createdAt: at(base, -1, 18, 5),
      updatedAt: at(base, -1, 18, 6),
      unread: true,
      analyze: false,
      messages: [
        msg("tom-1", "customer", at(base, -1, 18, 6),
          "4 bedroom in Beaverton. We have a safe and a pool table. Two flights of stairs. Need a Saturday in May.")
      ]
    });

    add({
      id: "maya",
      name: "Maya Chen",
      phone: "(503) 555-0108",
      email: "maya.chen.sample@example.com",
      channel: "whatsapp",
      stage: "survey",
      origin: "SE Hawthorne, 3rd floor, Portland",
      destination: "Alberta, Portland",
      requestedDate: nextMonthDay(base, 3, 4),
      createdAt: at(base, -1, 9, 5),
      updatedAt: at(base, -1, 9, 52),
      analyze: true,
      quoteNumber: "QL-2418",
      quoteStatus: "draft",
      aiAt: at(base, -1, 9, 52),
      messages: mayaThread(base),
      job: { date: day(base, 1), time: "10:00", kind: "survey", title: "Survey · Maya Chen" }
    });

    add({
      id: "ellen",
      name: "Ellen Park",
      phone: "(503) 555-0134",
      email: "ellen.park.sample@example.com",
      channel: "text",
      stage: "survey",
      origin: "The Pearl, Portland",
      destination: "Irvington, Portland",
      requestedDate: day(base, 14),
      createdAt: at(base, -2, 14, 2),
      updatedAt: at(base, -2, 14, 20),
      analyze: true,
      quoteNumber: "QL-2422",
      quoteStatus: "pending",
      submittedAt: at(base, -2, 15, 0),
      aiAt: at(base, -2, 14, 12),
      customerNote: "Binding, as requested. Piano crew is included.",
      messages: [
        msg("ellen-1", "customer", at(base, -2, 14, 4),
          "Moving a one bedroom in the Pearl. Upright piano. The building has an elevator but the loading dock is tight. Can you do a binding price? There is a sofa and about 15 boxes.",
          [photo("piano", "piano.jpg", "Upright piano"), photo("bedroom", "bedroom.jpg", "Bedroom")])
      ],
      after: function (thread) {
        thread.push(msg("ellen-hold", "office", at(base, -2, 14, 20),
          "Draft is in. I'm holding the binding number for Alex to approve before it goes to you."));
      },
      job: { date: day(base, 0), time: "15:30", kind: "survey", title: "Survey · Ellen Park" }
    });

    add({
      id: "andre",
      name: "Andre Okonkwo",
      phone: "(503) 555-0160",
      email: "andre.okonkwo.sample@example.com",
      channel: "web",
      stage: "quoted",
      origin: "Sellwood house, Portland",
      destination: "Milwaukie",
      requestedDate: nextMonthDay(base, 2, 21),
      createdAt: at(base, -8, 11, 15),
      updatedAt: at(base, -5, 16, 5),
      analyze: true,
      quoteNumber: "QL-2407",
      quoteStatus: "sent",
      mode: "hourly",
      submittedAt: at(base, -6, 10, 0),
      approvedAt: at(base, -5, 15, 40),
      sentAt: at(base, -5, 16, 2),
      aiAt: at(base, -8, 11, 20),
      messages: [
        msg("andre-1", "customer", at(base, -8, 11, 16),
          "3 bedroom house in Sellwood. One flight of stairs at pickup. Washer and dryer come with us. Treadmill in the garage. Looking at March 21."),
        msg("andre-2", "office", at(base, -8, 11, 28),
          "Thanks Andre. No photos yet, so the draft uses a 3-bedroom house list. Correct anything that isn't yours before we send a price.")
      ]
    });

    add({
      id: "helen",
      name: "Helen Cho",
      phone: "(503) 555-0194",
      email: "helen.cho.sample@example.com",
      channel: "whatsapp",
      stage: "quoted",
      origin: "Division apartment, Portland",
      destination: "Woodstock, Portland",
      requestedDate: day(base, 18),
      createdAt: at(base, -4, 13, 0),
      updatedAt: at(base, -1, 9, 30),
      analyze: true,
      quoteNumber: "QL-2426",
      quoteStatus: "sent",
      mode: "hourly",
      submittedAt: at(base, -2, 11, 0),
      approvedAt: at(base, -1, 9, 10),
      sentAt: at(base, -1, 9, 30),
      aiAt: at(base, -4, 13, 8),
      messages: [
        msg("helen-1", "customer", at(base, -4, 13, 2),
          "2 bedroom apartment on Division. Elevator, no stairs. We can be flexible on the date.")
      ]
    });

    add({
      id: "chris",
      name: "Chris Dalton",
      phone: "(503) 555-0119",
      email: "chris.dalton.sample@example.com",
      channel: "text",
      stage: "booked",
      origin: "Hosford-Abernethy apartment, Portland",
      destination: "Sellwood, Portland",
      requestedDate: day(base, 1),
      moveDate: day(base, 1),
      createdAt: at(base, -6, 8, 40),
      updatedAt: at(base, -4, 12, 15),
      analyze: true,
      quoteNumber: "QL-2398",
      quoteStatus: "booked",
      mode: "hourly",
      paid: true,
      submittedAt: at(base, -6, 15, 0),
      approvedAt: at(base, -5, 9, 0),
      sentAt: at(base, -5, 9, 20),
      bookedAt: at(base, -4, 12, 15),
      aiAt: at(base, -6, 8, 48),
      messages: [
        msg("chris-1", "customer", at(base, -6, 8, 44),
          "1 bedroom apartment, second floor, street parking. A morning slot this week if you have one.")
      ],
      after: function (thread) {
        thread.push(msg("chris-book", "customer", at(base, -4, 12, 12),
          "Book it for the morning. I'll pay the deposit here."));
        thread.push(msg("chris-pay", "ai", at(base, -4, 12, 15),
          "Deposit recorded in this demo. No card was charged. The job is on the calendar."));
      },
      job: { date: day(base, 1), time: "08:00", kind: "move", title: "Move · Chris Dalton" }
    });

    add({
      id: "rivera",
      name: "Luis Rivera",
      phone: "(503) 555-0188",
      email: "luis.rivera.sample@example.com",
      channel: "web",
      stage: "booked",
      origin: "Rivera Studio, E Burnside, Portland",
      destination: "Central Eastside, Portland",
      requestedDate: day(base, 6),
      moveDate: day(base, 6),
      createdAt: at(base, -9, 10, 0),
      updatedAt: at(base, -7, 11, 5),
      analyze: true,
      quoteNumber: "QL-2411",
      quoteStatus: "booked",
      mode: "hourly",
      paid: true,
      submittedAt: at(base, -9, 15, 0),
      approvedAt: at(base, -8, 9, 30),
      sentAt: at(base, -8, 9, 45),
      bookedAt: at(base, -7, 11, 5),
      aiAt: at(base, -9, 10, 6),
      messages: [
        msg("rivera-1", "customer", at(base, -9, 10, 2),
          "Small design studio on East Burnside. Four desks, a conference table, 20 boxes. Elevator and a loading dock. We need to be out before the lease ends.")
      ],
      after: function (thread) {
        thread.push(msg("rivera-book", "customer", at(base, -7, 11, 2),
          "Approved on our side. Deposit paid. Please hold the dock time."));
        thread.push(msg("rivera-pay", "ai", at(base, -7, 11, 5),
          "Deposit recorded in this demo. No card was charged. Rivera Studio is on the calendar."));
      },
      job: { date: day(base, 6), time: "08:30", kind: "move", title: "Move · Rivera Studio" }
    });

    add({
      id: "holt",
      name: "James Holt",
      phone: "(503) 555-0126",
      email: "james.holt.sample@example.com",
      channel: "whatsapp",
      stage: "moved",
      origin: "St. Johns house, Portland",
      destination: "Kenton, Portland",
      requestedDate: day(base, -3),
      moveDate: day(base, -3),
      createdAt: at(base, -14, 9, 0),
      updatedAt: at(base, -3, 16, 0),
      analyze: true,
      quoteNumber: "QL-2388",
      quoteStatus: "closed",
      mode: "hourly",
      paid: true,
      submittedAt: at(base, -13, 11, 0),
      approvedAt: at(base, -12, 8, 30),
      sentAt: at(base, -12, 9, 0),
      bookedAt: at(base, -11, 14, 0),
      aiAt: at(base, -14, 9, 8),
      messages: [
        msg("holt-1", "customer", at(base, -14, 9, 4),
          "3 bedroom house in St. Johns. One flight at the house. Washer and dryer come with us. Driveway at both ends.")
      ],
      after: function (thread) {
        thread.push(msg("holt-book", "customer", at(base, -11, 14, 5), "Deposit sent. See you move morning."));
        thread.push(msg("holt-done", "customer", at(base, -3, 16, 0), "We're in. Truck was the right size."));
      },
      job: { date: day(base, -3), time: "08:00", kind: "move", title: "Move · James Holt" }
    });

    add({
      id: "samira",
      name: "Samira Nunez",
      phone: "(503) 555-0155",
      email: "samira.nunez.sample@example.com",
      channel: "web",
      stage: "review",
      origin: "Mississippi apartment, Portland",
      destination: "Overlook, Portland",
      requestedDate: day(base, -12),
      moveDate: day(base, -12),
      createdAt: at(base, -20, 15, 30),
      updatedAt: at(base, -10, 18, 12),
      analyze: true,
      quoteNumber: "QL-2374",
      quoteStatus: "closed",
      mode: "flat",
      paid: true,
      submittedAt: at(base, -19, 10, 0),
      approvedAt: at(base, -18, 9, 0),
      sentAt: at(base, -18, 9, 20),
      bookedAt: at(base, -17, 12, 0),
      aiAt: at(base, -20, 15, 36),
      messages: [
        msg("samira-1", "customer", at(base, -20, 15, 32),
          "2 bedroom apartment on Mississippi. Elevator, no stairs. Can you send a binding price?")
      ],
      after: function (thread) {
        thread.push(msg("samira-book", "customer", at(base, -17, 12, 4), "Binding price works. Deposit paid."));
        thread.push(msg("samira-ask", "office", at(base, -11, 10, 0),
          "Glad you're in, Samira. If you have a minute, tell us whether the list matched the apartment."));
        thread.push(msg("samira-review", "customer", at(base, -10, 18, 12),
          "It matched. The crew was careful and the price did not move. Happy to refer you."));
      },
      job: { date: day(base, -12), time: "09:00", kind: "move", title: "Move · Samira Nunez" }
    });

    leads.sort(function (a, b) {
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    return {
      version: 1,
      sample: true,
      seededAt: base.toISOString(),
      settings: settings,
      leads: leads,
      messages: messages,
      inventories: inventories,
      quotes: quotes,
      jobs: jobs
    };
  }

  function preview(now) {
    const base = now ? new Date(now) : new Date();
    const settings = Estimate.defaultSettings();
    const messages = mayaThread(base);
    const result = Estimate.analyze({ name: "Maya Chen" }, messages, settings);
    return { settings: settings, messages: messages, result: result, name: "Maya Chen" };
  }

  return { create: create, preview: preview };
});
