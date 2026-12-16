(function () {
  const KEY = "loadlens.waitlist.v1";
  const form = document.getElementById("waitlist-form");
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  const trucks = document.getElementById("wl-trucks");
  if (trucks) {
    for (let n = 2; n <= 20; n += 1) {
      const option = document.createElement("option");
      option.value = String(n);
      option.textContent = n + (n === 1 ? " truck" : " trucks");
      trucks.appendChild(option);
    }
  }

  function loadList() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      return data && Array.isArray(data.entries) ? data.entries : [];
    } catch (err) {
      return [];
    }
  }

  function showSavedNote() {
    const note = document.getElementById("saved-note");
    if (!note) return;
    const entries = loadList();
    if (!entries.length) {
      note.hidden = true;
      return;
    }
    const last = entries[entries.length - 1];
    note.hidden = false;
    note.textContent = "This browser already has " + entries.length + " waitlist signup" + (entries.length === 1 ? "" : "s") + " saved locally. Latest: " + last.name + " at " + last.company + ".";
  }

  function paintDemo() {
    if (!window.LoadLensSeed || !window.LoadLensScenes) return;
    const preview = LoadLensSeed.preview(new Date());
    const result = preview.result;
    const photos = document.getElementById("demo-photos");
    if (photos) {
      const shots = [
        ["living", "Living room"],
        ["bedroom", "Primary bedroom"],
        ["kitchen", "Kitchen"],
        ["stairwell", "Stair video"]
      ];
      photos.innerHTML = shots.map(function (shot) {
        return LoadLensScenes.frame(shot[0], shot[1], shot[0] === "stairwell" ? "video" : "photo");
      }).join("");
    }
    const note = document.getElementById("demo-note");
    if (note) {
      note.textContent = result.rec.totals.pieces + " pieces in the draft. " + result.notes[result.notes.length - 1];
    }
    const figures = document.getElementById("demo-figures");
    if (figures) {
      const rows = [
        ["Cubic feet", String(result.rec.totals.cuft)],
        ["Weight", result.rec.totals.lbs.toLocaleString("en-US") + " lb"],
        ["Crew", result.rec.crew + " movers"],
        ["Truck", result.rec.truck.name],
        ["Hours", String(result.rec.hours.billed)],
        ["Hourly draft", LoadLensEstimate.money(result.price.total)]
      ];
      figures.innerHTML = rows.map(function (row) {
        return "<div><dt>" + row[0] + "</dt><dd>" + row[1] + "</dd></div>";
      }).join("");
    }
  }

  function setError(id, message) {
    const el = document.getElementById("err-" + id);
    const field = document.getElementById("wl-" + id);
    if (el) el.textContent = message || "";
    if (field) {
      if (message) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
      field.setAttribute("aria-describedby", "err-" + id);
    }
  }

  function validate(data) {
    const errors = {};
    if (!data.name || data.name.trim().length < 2) errors.name = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((data.email || "").trim())) {
      errors.email = "Enter a work email like alex@company.example.";
    }
    if (!data.company || data.company.trim().length < 2) errors.company = "Enter the company name.";
    const trucksValue = Number(data.trucks);
    if (!Number.isInteger(trucksValue) || trucksValue < 2 || trucksValue > 20) {
      errors.trucks = "Choose how many trucks you run, from 2 to 20.";
    }
    if (!data.role) errors.role = "Choose your role.";
    return errors;
  }

  if (form) {
    showSavedNote();
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      const errors = validate(data);
      ["name", "email", "company", "trucks", "role"].forEach(function (key) {
        setError(key, errors[key] || "");
      });
      const box = document.getElementById("form-errors");
      const keys = Object.keys(errors);
      if (keys.length) {
        box.hidden = false;
        box.innerHTML = "<strong>Check the form.</strong><ul>" + keys.map(function (key) {
          return "<li>" + errors[key] + "</li>";
        }).join("") + "</ul>";
        box.focus();
        const first = document.getElementById("wl-" + keys[0]);
        if (first) first.focus();
        return;
      }
      box.hidden = true;
      const entry = {
        name: data.name.trim(),
        email: data.email.trim(),
        company: data.company.trim(),
        trucks: Number(data.trucks),
        role: data.role,
        note: (data.note || "").trim(),
        at: new Date().toISOString()
      };
      try {
        const entries = loadList();
        entries.push(entry);
        localStorage.setItem(KEY, JSON.stringify({ version: 1, entries: entries }));
      } catch (err) {
        box.hidden = false;
        box.innerHTML = "<strong>This browser did not allow local storage, so the signup was not saved.</strong>";
        box.focus();
        return;
      }
      form.hidden = true;
      const success = document.getElementById("waitlist-success");
      success.hidden = false;
      success.innerHTML = "<h3>Saved on this browser</h3><p>Thanks, " + escapeHtml(entry.name) + ". " + escapeHtml(entry.company) + " (" + entry.trucks + " trucks) is on the waitlist stored in this browser. Nothing was sent to a server.</p><button class='btn btn-ghost' type='button' id='waitlist-again'>Add another company</button>";
      document.getElementById("waitlist-again").addEventListener("click", function () {
        success.hidden = true;
        form.hidden = false;
        form.reset();
        showSavedNote();
        document.getElementById("wl-name").focus();
      });
      showSavedNote();
    });
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  paintDemo();
})();
