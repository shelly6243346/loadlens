/* Stylized stand-ins for customer photos and video frames.
   They are drawings, labeled as samples, so the desk can run from a file:// page. */
(function (root) {
  function esc(value) {
    return String(value || "").replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function windowPane(x, y) {
    return '<rect x="' + x + '" y="' + y + '" width="64" height="40" rx="3" fill="#d5e4ea"/>' +
      '<rect x="' + (x + 6) + '" y="' + (y + 6) + '" width="52" height="28" fill="#c3d6df"/>';
  }

  const DRAW = {
    living: function () {
      return windowPane(22, 36) +
        '<rect x="36" y="108" width="168" height="46" rx="10" fill="#1e4a42"/>' +
        '<rect x="48" y="96" width="40" height="24" rx="6" fill="#c4622d"/>' +
        '<rect x="96" y="98" width="40" height="22" rx="6" fill="#e4b15a"/>' +
        '<rect x="150" y="128" width="78" height="8" fill="#1e4a42"/>' +
        '<rect x="168" y="136" width="42" height="18" fill="#9a4518"/>' +
        '<rect x="158" y="124" width="64" height="12" rx="2" fill="#c4a574"/>' +
        '<rect x="248" y="78" width="42" height="78" fill="#14352f"/>' +
        '<rect x="254" y="90" width="30" height="4" fill="#e4b15a"/>' +
        '<rect x="254" y="108" width="30" height="4" fill="#f6f0e6"/>' +
        '<rect x="254" y="126" width="30" height="4" fill="#f6f0e6"/>' +
        '<rect x="236" y="58" width="18" height="14" fill="#1c1915"/>' +
        '<rect x="230" y="72" width="30" height="6" fill="#1c1915"/>';
    },
    bedroom: function () {
      return windowPane(210, 34) +
        '<rect x="36" y="96" width="150" height="58" rx="8" fill="#fbf8f3" stroke="#1e4a42" stroke-width="3"/>' +
        '<rect x="44" y="86" width="46" height="22" rx="6" fill="#e4b15a"/>' +
        '<rect x="96" y="88" width="46" height="20" rx="6" fill="#c4622d"/>' +
        '<rect x="36" y="146" width="150" height="10" fill="#1e4a42"/>' +
        '<rect x="214" y="100" width="70" height="52" rx="4" fill="#9a4518"/>' +
        '<rect x="222" y="108" width="54" height="6" fill="#e7c8a4"/>' +
        '<rect x="222" y="122" width="54" height="6" fill="#e7c8a4"/>' +
        '<rect x="214" y="152" width="22" height="16" fill="#1e4a42"/>';
    },
    bedroom2: function () {
      return '<rect x="28" y="100" width="130" height="52" rx="6" fill="#1e4a42"/>' +
        '<rect x="36" y="90" width="40" height="18" rx="5" fill="#f6f0e6"/>' +
        '<rect x="28" y="146" width="130" height="8" fill="#14352f"/>' +
        '<rect x="190" y="88" width="86" height="64" rx="4" fill="#c4a574"/>' +
        '<rect x="200" y="100" width="66" height="5" fill="#f6f0e6"/>' +
        '<rect x="200" y="116" width="66" height="5" fill="#f6f0e6"/>' +
        '<rect x="200" y="132" width="40" height="5" fill="#1e4a42"/>' +
        '<rect x="250" y="40" width="28" height="36" rx="3" fill="#d5e4ea"/>';
    },
    kitchen: function () {
      return '<rect x="24" y="70" width="54" height="86" rx="3" fill="#d7dde0"/>' +
        '<rect x="30" y="78" width="42" height="28" fill="#eef3f4"/>' +
        '<rect x="30" y="114" width="42" height="32" fill="#c5ced1"/>' +
        '<rect x="100" y="108" width="42" height="36" fill="#c4a574"/>' +
        '<rect x="148" y="96" width="42" height="48" fill="#9a4518"/>' +
        '<rect x="196" y="86" width="42" height="58" fill="#1e4a42"/>' +
        '<rect x="244" y="100" width="42" height="44" fill="#e4b15a"/>' +
        '<rect x="96" y="44" width="180" height="16" rx="2" fill="#1c1915"/>' +
        '<rect x="108" y="48" width="28" height="8" fill="#c4622d"/>';
    },
    studio: function () {
      return windowPane(20, 32) +
        '<rect x="28" y="112" width="120" height="36" rx="8" fill="#1e4a42"/>' +
        '<rect x="168" y="96" width="70" height="52" rx="3" fill="#c4a574"/>' +
        '<rect x="250" y="108" width="40" height="40" fill="#9a4518"/>' +
        '<rect x="176" y="78" width="54" height="8" fill="#1c1915"/>' +
        '<rect x="248" y="88" width="36" height="14" fill="#e4b15a"/>';
    },
    piano: function () {
      return '<rect x="70" y="78" width="180" height="70" rx="4" fill="#1c1915"/>' +
        '<rect x="78" y="86" width="164" height="28" fill="#f7f1e6"/>' +
        '<rect x="86" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="100" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="114" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="128" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="142" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="156" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="170" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="184" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="198" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="212" y="86" width="6" height="28" fill="#1c1915"/>' +
        '<rect x="118" y="148" width="84" height="14" rx="2" fill="#9a4518"/>' +
        '<rect x="40" y="40" width="36" height="48" rx="3" fill="#d5e4ea"/>';
    },
    office: function () {
      return '<rect x="24" y="80" width="80" height="14" fill="#c4a574"/>' +
        '<rect x="36" y="94" width="8" height="40" fill="#1e4a42"/>' +
        '<rect x="84" y="94" width="8" height="40" fill="#1e4a42"/>' +
        '<rect x="130" y="88" width="70" height="48" rx="6" fill="#1e4a42"/>' +
        '<rect x="220" y="70" width="70" height="66" fill="#14352f"/>' +
        '<rect x="230" y="82" width="50" height="4" fill="#e4b15a"/>' +
        '<rect x="230" y="98" width="50" height="4" fill="#f6f0e6"/>' +
        '<rect x="24" y="150" width="28" height="18" fill="#9a4518"/>' +
        '<rect x="58" y="146" width="28" height="22" fill="#c4622d"/>';
    },
    dining: function () {
      return '<ellipse cx="160" cy="112" rx="70" ry="28" fill="#c4a574"/>' +
        '<rect x="150" y="112" width="8" height="36" fill="#9a4518"/>' +
        '<rect x="162" y="112" width="8" height="36" fill="#9a4518"/>' +
        '<circle cx="70" cy="100" r="16" fill="#1e4a42"/>' +
        '<circle cx="250" cy="100" r="16" fill="#1e4a42"/>' +
        '<circle cx="110" cy="156" r="16" fill="#1e4a42"/>' +
        '<circle cx="210" cy="156" r="16" fill="#1e4a42"/>' +
        '<rect x="24" y="36" width="50" height="32" rx="3" fill="#d5e4ea"/>';
    },
    garage: function () {
      return '<rect x="36" y="70" width="90" height="28" rx="4" fill="#1c1915"/>' +
        '<rect x="48" y="98" width="14" height="40" fill="#14352f"/>' +
        '<rect x="100" y="98" width="14" height="40" fill="#14352f"/>' +
        '<rect x="160" y="100" width="40" height="40" fill="#9a4518"/>' +
        '<rect x="208" y="88" width="40" height="52" fill="#c4a574"/>' +
        '<rect x="256" y="108" width="36" height="32" fill="#1e4a42"/>' +
        '<rect x="20" y="150" width="280" height="8" fill="#d7c4a8"/>';
    },
    hall: function () {
      return '<polygon points="40,150 160,48 280,150" fill="#e7dccb"/>' +
        '<rect x="132" y="78" width="56" height="72" fill="#c4622d"/>' +
        '<rect x="70" y="110" width="36" height="40" fill="#1e4a42"/>' +
        '<rect x="214" y="110" width="36" height="40" fill="#1e4a42"/>';
    },
    stairwell: function () {
      return '<rect x="70" y="36" width="16" height="120" fill="#9a4518"/>' +
        '<rect x="86" y="48" width="150" height="14" fill="#1e4a42"/>' +
        '<rect x="86" y="72" width="130" height="14" fill="#1e4a42"/>' +
        '<rect x="86" y="96" width="110" height="14" fill="#1e4a42"/>' +
        '<rect x="86" y="120" width="90" height="14" fill="#1e4a42"/>' +
        '<rect x="40" y="36" width="10" height="120" fill="#c4a574"/>';
    },
    street: function () {
      return '<rect x="0" y="120" width="320" height="40" fill="#cfc3b2"/>' +
        '<rect x="180" y="78" width="110" height="46" rx="4" fill="#1e4a42"/>' +
        '<rect x="188" y="86" width="28" height="16" fill="#d5e4ea"/>' +
        '<circle cx="200" cy="128" r="8" fill="#1c1915"/>' +
        '<circle cx="270" cy="128" r="8" fill="#1c1915"/>' +
        '<rect x="24" y="96" width="28" height="28" fill="#e4b15a"/>' +
        '<rect x="36" y="70" width="4" height="26" fill="#9a4518"/>';
    }
  };

  function frame(scene, label, kind) {
    const draw = DRAW[scene] || DRAW.living;
    const badge = kind === "video" ? "VIDEO" : "IMG";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="' + esc(label) + '">' +
      '<rect width="320" height="200" fill="#e6dccb"/>' +
      '<rect x="7" y="7" width="306" height="186" fill="#f7f1e6"/>' +
      draw() +
      '<text x="16" y="26" fill="#1e4a42" font-family="ui-monospace, monospace" font-size="11">' + badge + "</text>" +
      "</svg>";
  }

  root.LoadLensScenes = { frame: frame };
})(typeof globalThis !== "undefined" ? globalThis : this);
