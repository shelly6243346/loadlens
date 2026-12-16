/* LoadLens estimate rules.
   Deterministic on purpose: the same thread always drafts the same inventory.
   There is no network call and no model. Office staff can read every step. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LoadLensEstimate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CATALOG = [
    { id: "sofa3", name: "Sofa, 3-seat", category: "Furniture", room: "Living room", cuft: 50, lbs: 220 },
    { id: "loveseat", name: "Loveseat", category: "Furniture", room: "Living room", cuft: 35, lbs: 150 },
    { id: "armchair", name: "Armchair", category: "Furniture", room: "Living room", cuft: 12, lbs: 55 },
    { id: "coffee", name: "Coffee table", category: "Furniture", room: "Living room", cuft: 10, lbs: 40 },
    { id: "bookshelf", name: "Bookshelf", category: "Furniture", room: "Living room", cuft: 20, lbs: 85 },
    { id: "tv", name: "Television", category: "Furniture", room: "Living room", cuft: 8, lbs: 35 },
    { id: "queen", name: "Queen bed, frame and mattress", category: "Furniture", room: "Bedroom", cuft: 55, lbs: 200 },
    { id: "full", name: "Full bed, frame and mattress", category: "Furniture", room: "Bedroom", cuft: 45, lbs: 160 },
    { id: "dresser", name: "Dresser", category: "Furniture", room: "Bedroom", cuft: 30, lbs: 140 },
    { id: "nightstand", name: "Nightstand", category: "Furniture", room: "Bedroom", cuft: 5, lbs: 28 },
    { id: "desk", name: "Desk", category: "Furniture", room: "Office", cuft: 22, lbs: 80 },
    { id: "officechair", name: "Office chair", category: "Furniture", room: "Office", cuft: 8, lbs: 30 },
    { id: "diningtable", name: "Dining table", category: "Furniture", room: "Dining room", cuft: 30, lbs: 120 },
    { id: "diningchair", name: "Dining chair", category: "Furniture", room: "Dining room", cuft: 5, lbs: 15 },
    { id: "fridge", name: "Refrigerator", category: "Appliance", room: "Kitchen", cuft: 45, lbs: 280 },
    { id: "washer", name: "Washer", category: "Appliance", room: "Laundry", cuft: 25, lbs: 175 },
    { id: "dryer", name: "Dryer", category: "Appliance", room: "Laundry", cuft: 25, lbs: 125 },
    { id: "box_s", name: "Small box", category: "Boxes", room: "General", cuft: 1.5, lbs: 20 },
    { id: "box_m", name: "Medium box", category: "Boxes", room: "General", cuft: 3, lbs: 35 },
    { id: "box_l", name: "Large box", category: "Boxes", room: "General", cuft: 4.5, lbs: 50 },
    { id: "wardrobe", name: "Wardrobe box", category: "Boxes", room: "Bedroom", cuft: 10, lbs: 35 },
    { id: "piano_up", name: "Upright piano", category: "Specialty", room: "Living room", cuft: 60, lbs: 500, specialty: true, feeKey: "piano" },
    { id: "piano_grand", name: "Baby grand piano", category: "Specialty", room: "Living room", cuft: 90, lbs: 700, specialty: true, feeKey: "piano" },
    { id: "safe", name: "Safe", category: "Specialty", room: "Bedroom", cuft: 12, lbs: 350, specialty: true, feeKey: "safe" },
    { id: "pool", name: "Pool table", category: "Specialty", room: "Game room", cuft: 40, lbs: 650, specialty: true, feeKey: "poolTable" },
    { id: "treadmill", name: "Treadmill", category: "Specialty", room: "Garage", cuft: 25, lbs: 220, specialty: true, feeKey: "exercise" }
  ];

  const SCENE_ITEMS = {
    living: ["sofa3", "coffee", "bookshelf", "tv", "armchair"],
    bedroom: ["queen", "dresser", "nightstand", "nightstand"],
    bedroom2: ["full", "dresser", "nightstand"],
    kitchen: ["fridge", "box_m", "box_m", "box_m", "box_m", "box_m", "box_m", "box_l", "box_l", "box_l", "box_l"],
    studio: ["sofa3", "coffee", "queen", "dresser", "desk", "wardrobe", "box_m", "box_m", "box_m", "box_m", "box_m", "box_m"],
    piano: ["piano_up"],
    office: ["desk", "officechair", "bookshelf", "box_m", "box_m", "box_m"],
    dining: ["diningtable", "diningchair", "diningchair", "diningchair", "diningchair", "diningchair", "diningchair"],
    garage: ["treadmill", "box_l", "box_l", "box_l"]
  };

  const FURNITURE_SCENES = new Set(Object.keys(SCENE_ITEMS));

  const RULES = [
    "Photo and video labels add the cube-sheet rows for that room. A video of stairs does not invent furniture.",
    "A home-size template runs only when the customer states a size and sends no room photos. Office moves use an office template instead.",
    "“No piano” is not a piano. An upright or a baby grand is a specialty item with its own fee.",
    "“3rd floor” is counted as 3 flights until someone changes the flight count.",
    "“No stairs” clears stairs. “No elevator” clears the elevator.",
    "A piano, safe, or pool table sets the crew to at least 3. Two of those pieces set it to at least 4. A piano or pool table needs at least a 16 ft truck.",
    "Handling hours are cubic feet divided by that crew’s planning rate. Travel and access time are added, the total rounds up to the next half hour, then the minimum hours apply.",
    "The smallest truck that fits is chosen. If it would be more than 90% full, the next size up is recommended.",
    "A binding quote adds the cushion percent to labor and extra-truck time only. Specialty fees sit outside the cushion.",
    "The same thread always produces the same draft. Nothing is sent to a server."
  ];

  function defaultSettings() {
    return {
      companyName: "Northline Moving",
      ownerName: "Alex Rivera",
      city: "Portland, Oregon",
      phone: "(503) 555-0199",
      email: "hello@northline.example",
      trucksOwned: 6,
      rates: { 2: 168, 3: 228, 4: 288, 5: 348, 6: 408 },
      extraTruckHourly: 65,
      minimumHours: 3,
      travelHours: 1,
      handlingRate: { 2: 120, 3: 180, 4: 230, 5: 280, 6: 320 },
      hoursPerFlight: 0.5,
      longCarryHours: 0.75,
      elevatorHours: 0.5,
      parkingHours: 0.5,
      tightTurnHours: 0.5,
      crewCuft: { 3: 450, 4: 1000 },
      crewLbs: { 3: 4000, 4: 8000 },
      trucks: [
        { id: "van", name: "Cargo van", capacity: 300 },
        { id: "t12", name: "12 ft truck", capacity: 500 },
        { id: "t16", name: "16 ft truck", capacity: 900 },
        { id: "t22", name: "22 ft truck", capacity: 1250 },
        { id: "t26", name: "26 ft truck", capacity: 1650 }
      ],
      fees: { piano: 275, safe: 185, poolTable: 240, exercise: 95 },
      feeLabels: {
        piano: "Piano handling",
        safe: "Safe handling",
        poolTable: "Pool table handling",
        exercise: "Exercise equipment"
      },
      depositPercent: 20,
      depositMinimum: 150,
      bindingPercent: 12,
      taxPercent: 0,
      followUpDays: 3,
      followUpTemplate:
        "Hi {name}, this is {company}. Your quote is still open at {total}. The item list is in this thread. Reply here to book, or tell us what to change. We hold this figure for 7 days."
    };
  }

  function catalogById(id) {
    return CATALOG.find(function (row) { return row.id === id; }) || null;
  }

  function roundCents(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function slug(value) {
    return String(value || "item").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function blankAccess() {
    return {
      stairs: false,
      flights: 0,
      longCarry: false,
      elevator: false,
      parking: false,
      tightTurn: false
    };
  }

  function addItem(list, catalogId, qty, source, room) {
    const base = catalogById(catalogId);
    if (!base || !qty) return;
    const roomName = room || base.room;
    const found = list.find(function (row) {
      return row.catalogId === catalogId && row.room === roomName;
    });
    if (found) {
      found.qty += qty;
      if (found.sources.indexOf(source) === -1) found.sources.push(source);
      return;
    }
    list.push({
      id: catalogId + "-" + slug(roomName),
      catalogId: catalogId,
      name: base.name,
      category: base.category,
      room: roomName,
      qty: qty,
      cuft: base.cuft,
      lbs: base.lbs,
      specialty: !!base.specialty,
      feeKey: base.feeKey || null,
      sources: [source]
    });
  }

  function hasItem(list, catalogId) {
    return list.some(function (row) { return row.catalogId === catalogId; });
  }

  function setBoxQty(list, qty, source) {
    const found = list.find(function (row) { return row.catalogId === "box_m"; });
    if (found) {
      found.qty = qty;
      if (found.sources.indexOf(source) === -1) found.sources.push(source);
      return;
    }
    addItem(list, "box_m", qty, source, "General");
  }

  function homeTemplate(list, bedrooms, home) {
    const source = "Template: " + bedrooms + "-bedroom " + home;
    addItem(list, "sofa3", 1, source);
    addItem(list, "coffee", 1, source);
    addItem(list, "tv", 1, source);
    addItem(list, "bookshelf", 1, source);
    addItem(list, "armchair", bedrooms >= 3 ? 2 : 1, source);
    if (bedrooms >= 2) addItem(list, "loveseat", 1, source);
    if (bedrooms >= 2) {
      addItem(list, "diningtable", 1, source);
      addItem(list, "diningchair", bedrooms >= 3 ? 6 : 4, source);
    }
    addItem(list, "queen", 1, source);
    addItem(list, "dresser", 1, source);
    addItem(list, "nightstand", 2, source);
    for (let i = 1; i < bedrooms; i += 1) {
      addItem(list, "full", 1, source);
      addItem(list, "dresser", 1, source);
      addItem(list, "nightstand", 1, source);
    }
    addItem(list, "box_m", 10 * bedrooms, source);
    addItem(list, "box_l", 3 * bedrooms, source);
    addItem(list, "wardrobe", bedrooms, source);
    addItem(list, "fridge", 1, source);
    if (home === "house") {
      addItem(list, "washer", 1, source);
      addItem(list, "dryer", 1, source);
    }
  }

  function studioTemplate(list) {
    const source = "Template: studio";
    ["sofa3", "coffee", "queen", "dresser", "desk", "wardrobe"].forEach(function (id) {
      addItem(list, id, 1, source);
    });
    addItem(list, "box_m", 8, source);
    addItem(list, "fridge", 1, source);
  }

  function officeTemplate(list) {
    const source = "Template: office";
    addItem(list, "desk", 4, source);
    addItem(list, "officechair", 4, source);
    addItem(list, "diningtable", 1, source, "Conference");
    addItem(list, "diningchair", 6, source, "Conference");
    addItem(list, "bookshelf", 2, source, "Office");
    addItem(list, "box_m", 20, source, "Office");
  }

  const WORD_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, a: 1, an: 1 };
  const FLOOR_NUM = { second: 2, third: 3, fourth: 4, fifth: 5, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5 };

  function wordOrDigit(token) {
    if (!token) return null;
    const lower = token.toLowerCase();
    if (WORD_NUM[lower]) return WORD_NUM[lower];
    const n = parseInt(lower, 10);
    return Number.isFinite(n) ? n : null;
  }

  function bedroomCount(text) {
    const digit = text.match(/(\d+)\s*-?\s*bed(?:room)?s?\b/i);
    if (digit) return clamp(parseInt(digit[1], 10), 0, 8);
    const word = text.match(/\b(one|two|three|four|five|six)\s*-?\s*bed(?:room)?s?\b/i);
    if (word) return WORD_NUM[word[1].toLowerCase()];
    return null;
  }

  function customerText(messages) {
    return (messages || [])
      .filter(function (message) { return message.role === "customer"; })
      .map(function (message) { return message.text || ""; })
      .join("\n");
  }

  function stripNegations(text) {
    return text
      .replace(/\bno piano\b[^.\n]*/gi, "")
      .replace(/\bnot a piano\b[^.\n]*/gi, "")
      .replace(/\bneighbor'?s piano\b[^.\n]*/gi, "");
  }

  function readAccess(text, notes) {
    const access = blankAccess();
    const floor = text.match(/\b(second|third|fourth|fifth|2nd|3rd|4th|5th)\s+floor\b/i);
    if (floor) {
      const flights = FLOOR_NUM[floor[1].toLowerCase()];
      access.stairs = true;
      access.flights = flights;
      notes.push("“" + floor[0] + "” is counted as " + flights + " flights. Change the count if the ground floor is numbered differently.");
    }
    const flight = text.match(/\b(one|two|three|four|five|six|a|an|\d+)\s+flights?\b/i);
    if (flight) {
      access.stairs = true;
      access.flights = wordOrDigit(flight[1]) || 1;
    }
    if (/\bstairs\b|walk-?up|walkup/i.test(text)) {
      access.stairs = true;
      if (access.flights < 1) access.flights = 1;
    }
    if (/\belevator\b/i.test(text)) access.elevator = true;
    if (/\bno elevator\b/i.test(text)) {
      access.elevator = false;
      if (/\bfloor\b|walk-?up|walkup/i.test(text)) {
        access.stairs = true;
        if (access.flights < 1) access.flights = 1;
      }
    }
    if (/\bno stairs\b/i.test(text)) {
      access.stairs = false;
      access.flights = 0;
      notes.push("“No stairs” cleared the stair flag.");
    }
    if (/long carry|half a block|down the block|far from the (?:truck|curb|door)/i.test(text)) {
      access.longCarry = true;
    }
    if (/street parking|no parking|parking permit|loading zone|loading dock|tight dock/i.test(text)) {
      access.parking = true;
    }
    return access;
  }

  function parse(lead, messages) {
    const items = [];
    const notes = [];
    const text = customerText(messages);
    const cleaned = stripNegations(text);
    let sawRoomPhoto = false;
    let sawStairVideo = false;

    (messages || []).forEach(function (message) {
      if (message.role !== "customer" || !message.attachments) return;
      message.attachments.forEach(function (attachment) {
        const scene = attachment.scene;
        if (attachment.type === "video" && (scene === "stairs" || scene === "stairwell")) {
          sawStairVideo = true;
          notes.push("Video: stairwell with a turn and a handrail on one side.");
          return;
        }
        const rows = SCENE_ITEMS[scene];
        if (!rows) return;
        sawRoomPhoto = true;
        const label = attachment.caption || scene;
        rows.forEach(function (id) {
          addItem(items, id, 1, "Photo: " + label);
        });
      });
    });

    const office = /design studio|office move|\bour office\b|conference table/i.test(cleaned);
    const studio = /\bstudio\b/i.test(cleaned) && !office;
    const bedrooms = bedroomCount(cleaned);
    let home = "apartment";
    if (/apartment|condo|\bflat\b|walk-?up|studio/i.test(cleaned)) home = "apartment";
    else if (/\bhouse\b|\bhome\b|\bgarage\b/i.test(cleaned) || (bedrooms && bedrooms >= 3)) home = "house";

    if (!sawRoomPhoto) {
      if (office) {
        officeTemplate(items);
        notes.push("No room photos. Used the office template.");
      } else if (studio) {
        studioTemplate(items);
        notes.push("No room photos. Used the studio template.");
      } else if (bedrooms) {
        homeTemplate(items, bedrooms, home);
        notes.push("No room photos. Used the " + bedrooms + "-bedroom " + home + " template.");
      } else {
        notes.push("No room photos and no home size. Add items by hand or ask for photos.");
      }
    } else {
      notes.push("Rooms in the photos were listed. A whole-home template was not added on top.");
    }

    if (sawStairVideo) notes.push("Tight stair turn added from the video.");

    if (/baby grand|grand piano/i.test(cleaned) && !hasItem(items, "piano_grand")) {
      addItem(items, "piano_grand", 1, "Message: piano");
    } else if (/\bpiano\b/i.test(cleaned) && !hasItem(items, "piano_up") && !hasItem(items, "piano_grand")) {
      addItem(items, "piano_up", 1, "Message: piano");
    }
    if (/\bpool table\b/i.test(cleaned) && !hasItem(items, "pool")) addItem(items, "pool", 1, "Message: pool table");
    if (/\bsafe\b/i.test(cleaned) && !hasItem(items, "safe")) addItem(items, "safe", 1, "Message: safe");
    if (/treadmill|peloton|exercise bike/i.test(cleaned) && !hasItem(items, "treadmill")) {
      addItem(items, "treadmill", 1, "Message: treadmill");
    }
    if (/\bsofa\b|sectional/i.test(cleaned) && !hasItem(items, "sofa3")) addItem(items, "sofa3", 1, "Message: sofa");
    if (/\bfridge\b|refrigerator/i.test(cleaned) && !hasItem(items, "fridge")) addItem(items, "fridge", 1, "Message: refrigerator");
    if (/\bwasher\b/i.test(cleaned) && !hasItem(items, "washer")) addItem(items, "washer", 1, "Message: washer");
    if (/\bdryer\b/i.test(cleaned) && !hasItem(items, "dryer")) addItem(items, "dryer", 1, "Message: dryer");

    const boxCount = cleaned.match(/\b(\d+)\s+boxes\b/i);
    if (boxCount) setBoxQty(items, clamp(parseInt(boxCount[1], 10), 1, 200), "Message: box count");

    if (!boxCount && /a lot of books|many books|tons of books/i.test(cleaned)) {
      addItem(items, "box_m", 8, "Message: books", "Books");
      notes.push("“A lot of books” added 8 medium boxes. Change the count if you can see the shelves.");
    } else if (!boxCount && /\bbooks\b/i.test(cleaned)) {
      addItem(items, "box_m", 4, "Message: books", "Books");
    }

    const access = readAccess(text, notes);
    if (sawStairVideo) {
      access.tightTurn = true;
      if (!access.stairs) {
        access.stairs = true;
        access.flights = Math.max(1, access.flights);
        notes.push("The stair video turned the stair flag on.");
      }
    }

    let preferredMode = "hourly";
    if (/binding|flat price|flat rate|not-to-exceed|not to exceed|firm price/i.test(text)) {
      preferredMode = "flat";
      notes.push("Customer asked for a binding figure. The quote opens in flat mode.");
    }

    return {
      items: items,
      access: access,
      notes: notes,
      preferredMode: preferredMode,
      sawRoomPhoto: sawRoomPhoto
    };
  }

  function totals(items) {
    let cuft = 0;
    let lbs = 0;
    let pieces = 0;
    (items || []).forEach(function (item) {
      const qty = Number(item.qty) || 0;
      cuft += (Number(item.cuft) || 0) * qty;
      lbs += (Number(item.lbs) || 0) * qty;
      pieces += qty;
    });
    return { cuft: round2(cuft), lbs: Math.round(lbs), pieces: pieces, lines: (items || []).length };
  }

  function heavyCount(items) {
    let count = 0;
    (items || []).forEach(function (item) {
      if (item.feeKey === "piano" || item.feeKey === "safe" || item.feeKey === "poolTable") count += Number(item.qty) || 0;
    });
    return count;
  }

  function hasPianoOrPool(items) {
    return (items || []).some(function (item) {
      return (item.feeKey === "piano" || item.feeKey === "poolTable") && Number(item.qty) > 0;
    });
  }

  function recommend(items, access, settings) {
    const cfg = settings || defaultSettings();
    const sum = totals(items);
    const reasons = [];
    let crew = 2;
    if (sum.cuft > cfg.crewCuft[3] || sum.lbs > cfg.crewLbs[3]) {
      crew = 3;
      reasons.push("Cube or weight is past the 2-mover line (" + cfg.crewCuft[3] + " cu ft or " + cfg.crewLbs[3].toLocaleString("en-US") + " lb).");
    } else {
      reasons.push(sum.cuft + " cu ft is inside the 2-mover range (up to " + cfg.crewCuft[3] + " cu ft).");
    }
    if (sum.cuft > cfg.crewCuft[4] || sum.lbs > cfg.crewLbs[4]) {
      crew = 4;
      reasons.push("Cube or weight is past the 3-mover line (" + cfg.crewCuft[4] + " cu ft or " + cfg.crewLbs[4].toLocaleString("en-US") + " lb).");
    }
    const heavy = heavyCount(items);
    if (heavy >= 2) {
      crew = Math.max(crew, 4);
      reasons.push("Two or more pianos, safes, or pool tables: crew set to at least 4.");
    } else if (heavy === 1) {
      crew = Math.max(crew, 3);
      reasons.push("Piano, safe, or pool table: crew set to at least 3.");
    }
    crew = clamp(crew, 2, 6);

    const trucks = (cfg.trucks || []).slice().sort(function (a, b) { return a.capacity - b.capacity; });
    let truck = trucks[trucks.length - 1] || { id: "t26", name: "26 ft truck", capacity: 1650 };
    let truckReason = "Using the largest truck on the rate card.";
    for (let i = 0; i < trucks.length; i += 1) {
      if (trucks[i].capacity >= sum.cuft) {
        truck = trucks[i];
        truckReason = sum.cuft + " cu ft fits a " + truck.name + " (" + truck.capacity + " cu ft).";
        const fill = sum.cuft / truck.capacity;
        if (fill > 0.9 && trucks[i + 1]) {
          const bumped = trucks[i + 1];
          truckReason += " That is " + Math.round(fill * 100) + "% full, so the next size up is " + bumped.name + ".";
          truck = bumped;
        }
        break;
      }
    }
    if (sum.cuft > truck.capacity && trucks.length) {
      truck = trucks[trucks.length - 1];
      truckReason = sum.cuft + " cu ft is over one " + truck.name + " (" + truck.capacity + " cu ft).";
    }
    if (hasPianoOrPool(items)) {
      const floor = trucks.find(function (row) { return row.id === "t16"; }) || trucks.find(function (row) {
        return row.capacity >= 900;
      });
      if (floor && truck.capacity < floor.capacity) {
        truck = floor;
        truckReason += " A piano or pool table needs at least a " + floor.name + ".";
      }
    }

    const trucksNeeded = truck.capacity > 0 ? Math.max(1, Math.ceil((sum.cuft - 1e-9) / truck.capacity)) : 1;
    if (trucksNeeded > 1) {
      truckReason += " Plan on " + trucksNeeded + " trucks.";
    }

    const accessSafe = access || blankAccess();
    const rate = Number(cfg.handlingRate[crew]) || Number(cfg.handlingRate[3]) || 180;
    const handling = sum.cuft > 0 && rate > 0 ? sum.cuft / rate : 0;
    const travel = sum.cuft > 0 ? Number(cfg.travelHours) || 0 : 0;
    const stairs = accessSafe.stairs ? (Number(accessSafe.flights) || 0) * (Number(cfg.hoursPerFlight) || 0) : 0;
    const longCarry = accessSafe.longCarry ? Number(cfg.longCarryHours) || 0 : 0;
    const elevator = accessSafe.elevator ? Number(cfg.elevatorHours) || 0 : 0;
    const parking = accessSafe.parking ? Number(cfg.parkingHours) || 0 : 0;
    const tightTurn = accessSafe.tightTurn ? Number(cfg.tightTurnHours) || 0 : 0;
    const raw = handling + travel + stairs + longCarry + elevator + parking + tightTurn;
    const minimum = Number(cfg.minimumHours) || 0;
    let billed = 0;
    if (sum.cuft > 0) {
      billed = Math.ceil(raw * 2 - 1e-9) / 2;
      if (billed < minimum) billed = minimum;
    }
    const hours = {
      handling: round2(handling),
      rate: rate,
      travel: travel,
      stairs: round2(stairs),
      flights: accessSafe.stairs ? Number(accessSafe.flights) || 0 : 0,
      longCarry: longCarry,
      elevator: elevator,
      parking: parking,
      tightTurn: tightTurn,
      raw: round2(raw),
      minimum: minimum,
      billed: billed
    };

    return {
      totals: sum,
      crew: crew,
      crewReasons: reasons,
      truck: { id: truck.id, name: truck.name, capacity: truck.capacity },
      truckReason: truckReason,
      trucksNeeded: sum.cuft > 0 ? trucksNeeded : 1,
      hours: hours,
      ready: sum.pieces > 0
    };
  }

  function trucksNeeded(cuft, truck) {
    if (!truck || !truck.capacity || cuft <= 0) return 1;
    return Math.max(1, Math.ceil((cuft - 1e-9) / truck.capacity));
  }

  function price(input) {
    const cfg = input.settings || defaultSettings();
    const items = input.items || [];
    const hours = Math.max(0, Number(input.hours) || 0);
    const crew = clamp(Number(input.crew) || 2, 2, 6);
    const rate = Number(cfg.rates[crew]) || 0;
    const needed = Math.max(1, Number(input.trucksNeeded) || 1);
    const extraTrucks = needed - 1;
    const labor = roundCents(hours * rate);
    const extra = roundCents(extraTrucks * hours * (Number(cfg.extraTruckHourly) || 0));
    const lines = [];
    if (input.mode === "flat") {
      const cushion = Math.round((labor + extra) * ((Number(cfg.bindingPercent) || 0) / 100));
      lines.push({
        id: "labor",
        kind: "labor",
        label: crew + " movers and a truck",
        detail: hours + " estimated hours × " + money(rate) + " before the binding cushion",
        qty: hours,
        unit: rate,
        amount: labor
      });
      if (extra > 0) {
        lines.push({
          id: "extra-truck",
          kind: "truck",
          label: "Extra truck",
          detail: extraTrucks + " × " + hours + " hours × " + money(cfg.extraTruckHourly),
          qty: extraTrucks,
          unit: roundCents(hours * cfg.extraTruckHourly),
          amount: extra
        });
      }
      lines.push({
        id: "cushion",
        kind: "cushion",
        label: "Binding cushion (" + cfg.bindingPercent + "%)",
        detail: "Applied to labor and extra truck time. Specialty fees are not marked up.",
        qty: 1,
        unit: cushion,
        amount: cushion
      });
    } else {
      lines.push({
        id: "labor",
        kind: "labor",
        label: crew + " movers and a truck",
        detail: hours + " hours × " + money(rate) + ", then the actual time if the job runs long",
        qty: hours,
        unit: rate,
        amount: labor
      });
      if (extra > 0) {
        lines.push({
          id: "extra-truck",
          kind: "truck",
          label: "Extra truck",
          detail: extraTrucks + " × " + hours + " hours × " + money(cfg.extraTruckHourly),
          qty: extraTrucks,
          unit: roundCents(hours * cfg.extraTruckHourly),
          amount: extra
        });
      }
    }

    items.forEach(function (item) {
      if (!item.feeKey || !(Number(item.qty) > 0)) return;
      const unit = Number(cfg.fees[item.feeKey]) || 0;
      const qty = Number(item.qty) || 0;
      lines.push({
        id: "fee-" + item.id,
        kind: "specialty",
        label: (cfg.feeLabels[item.feeKey] || "Specialty") + " — " + item.name,
        detail: "Flat fee, per piece",
        qty: qty,
        unit: unit,
        amount: roundCents(unit * qty)
      });
    });

    (input.extras || []).forEach(function (extraLine) {
      const amount = roundCents(Number(extraLine.amount) || 0);
      lines.push({
        id: extraLine.id,
        kind: "extra",
        label: extraLine.label || "Extra",
        detail: "Added by the office",
        qty: 1,
        unit: amount,
        amount: amount
      });
    });

    const discount = Math.max(0, roundCents(Number(input.discount) || 0));
    const beforeDiscount = roundCents(lines.reduce(function (sum, line) { return sum + line.amount; }, 0));
    const discountApplied = Math.min(discount, beforeDiscount);
    if (discountApplied > 0) {
      lines.push({
        id: "discount",
        kind: "discount",
        label: "Discount",
        detail: "",
        qty: 1,
        unit: -discountApplied,
        amount: -discountApplied
      });
    }
    const subtotal = roundCents(beforeDiscount - discountApplied);
    const tax = roundCents(subtotal * ((Number(cfg.taxPercent) || 0) / 100));
    if (tax > 0) {
      lines.push({
        id: "tax",
        kind: "tax",
        label: "Tax (" + cfg.taxPercent + "%)",
        detail: "",
        qty: 1,
        unit: tax,
        amount: tax
      });
    }
    const total = roundCents(subtotal + tax);
    const depositRaw = Math.max(total * ((Number(cfg.depositPercent) || 0) / 100), total > 0 ? Number(cfg.depositMinimum) || 0 : 0);
    const deposit = roundCents(Math.min(Math.round(depositRaw), total));
    return {
      lines: lines,
      subtotal: subtotal,
      tax: tax,
      total: total,
      deposit: deposit,
      rate: rate,
      mode: input.mode === "flat" ? "flat" : "hourly",
      ready: (input.ready !== false) && hours > 0 && total > 0
    };
  }

  function money(n) {
    const value = roundCents(n);
    const sign = value < 0 ? "-" : "";
    const abs = Math.abs(value).toFixed(2);
    const parts = abs.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + "$" + parts.join(".");
  }

  function analyze(lead, messages, settings) {
    const cfg = settings || defaultSettings();
    const parsed = parse(lead, messages);
    const rec = recommend(parsed.items, parsed.access, cfg);
    const priced = price({
      crew: rec.crew,
      hours: rec.hours.billed,
      truck: rec.truck,
      trucksNeeded: rec.trucksNeeded,
      items: parsed.items,
      mode: parsed.preferredMode,
      discount: 0,
      extras: [],
      settings: cfg,
      ready: rec.ready
    });
    return {
      items: parsed.items,
      access: parsed.access,
      notes: parsed.notes,
      preferredMode: parsed.preferredMode,
      rec: rec,
      price: priced
    };
  }

  function aiSummary(result, settings) {
    const cfg = settings || defaultSettings();
    const sum = result.rec.totals;
    const truck = result.rec.truck;
    const mode = result.preferredMode === "flat" ? "binding" : "hourly";
    const flags = [];
    const access = result.access;
    if (access.stairs) flags.push(access.flights + " flight" + (access.flights === 1 ? "" : "s") + " of stairs");
    if (access.tightTurn) flags.push("tight stair turn");
    if (access.longCarry) flags.push("long carry");
    if (access.elevator) flags.push("elevator");
    if (access.parking) flags.push("parking constraint");
    return "Draft inventory: " + sum.lines + " lines, " + sum.pieces + " pieces, " +
      sum.cuft + " cu ft, about " + sum.lbs.toLocaleString("en-US") + " lb. " +
      result.rec.crew + " movers, " + truck.name + ", " + result.rec.hours.billed +
      " hours (" + mode + " " + money(result.price.total) + " at the " + cfg.companyName + " rate card). " +
      (flags.length ? "Access: " + flags.join(", ") + "." : "No access flags from the thread.");
  }

  return {
    CATALOG: CATALOG,
    SCENE_ITEMS: SCENE_ITEMS,
    FURNITURE_SCENES: FURNITURE_SCENES,
    RULES: RULES,
    defaultSettings: defaultSettings,
    catalogById: catalogById,
    parse: parse,
    totals: totals,
    recommend: recommend,
    trucksNeeded: trucksNeeded,
    price: price,
    analyze: analyze,
    aiSummary: aiSummary,
    money: money,
    roundCents: roundCents,
    blankAccess: blankAccess
  };
});
