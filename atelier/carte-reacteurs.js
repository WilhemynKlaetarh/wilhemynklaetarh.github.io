(() => {
  "use strict";

  const API_URL =
    "https://pub-370de0d65aff447c8c28c325cda16e86.r2.dev/parc.json";

  const SITES = {
    "BELLEVILLE": [47.508946, 2.875676],
    "BLAYAIS": [45.257605, -0.690606],
    "BUGEY": [45.801148, 5.266072],
    "CATTENOM": [49.415953, 6.218271],
    "CHINON": [47.228727, 0.168307],
    "CHOOZ": [50.090344, 4.789588],
    "CIVAUX": [46.462180, 0.648879],
    "CRUAS": [44.632830, 4.750824],
    "DAMPIERRE": [47.732638, 2.517824],
    "FLAMANVILLE": [49.535986, -1.883342],
    "GOLFECH": [44.105751, 0.845720],
    "GRAVELINES": [51.012846, 2.139287],
    "NOGENT": [48.514581, 3.524182],
    "PALUEL": [49.858754, 0.634759],
    "PENLY": [49.976144, 1.210236],
    "ST ALBAN": [45.405445, 4.755573],
    "ST LAURENT": [47.720248, 1.580217],
    "TRICASTIN": [44.326355, 4.731541]
  };

  const STATES = {
    NOMINAL: ["led-nominal", "Nominal"],
    STOPPED: ["led-stopped", "À l'arrêt"],
    REDUCED: ["led-reduced", "Capacité réduite"],
    CLIMATE_STOP: ["led-climate-stop", "Arrêt climatique"],
    INCREASE: ["led-increase", "Forte hausse"],
    INCREASE_REDUCED: [
      "led-increase-reduced", "Forte hausse, capacité réduite"
    ],
    DECREASE: ["led-decrease", "Forte baisse"],
    DECREASE_REDUCED: [
      "led-decrease-reduced", "Forte baisse, capacité réduite"
    ]
  };

  const fmtNumber = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
  const fmtDate = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Paris"
  });

  function formatDate(iso) {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? "Date inconnue" : fmtDate.format(date);
  }

  function siteName(reactorName) {
    return reactorName.replace(/\s+\d+$/, "");
  }

  function reactorNumber(reactorName) {
    const match = reactorName.match(/\d+$/);
    return match ? Number(match[0]) : 0;
  }

  function markerOffset(index, count) {
    const spacing = 23;
    return [index * spacing, 0];
  }

  function createMarker(name, reactor, offset, map) {
    const [dx, dy] = offset;
    const site = siteName(name);
    const state = STATES[reactor.state];
    if (!state) throw new Error(`État inconnu pour ${name}: ${reactor.state}`);
    const cssClass = state[0] + (reactor.state_current ? "" : " is-stale");
    const coords = SITES[site];
    if (!coords) throw new Error(`Coordonnées manquantes pour ${site}`);

    const icon = L.divIcon({
      className: "parc-reactor-icon",
      html: `<span class="parc-led ${cssClass}" aria-hidden="true"></span>`,
      iconSize: [18, 18],
      iconAnchor: [9 - dx, 9 - dy],
      tooltipAnchor: [dx, dy],
      popupAnchor: [dx, dy - 10]
    });

    const mw = fmtNumber.format(reactor.power_mw);
    const status = reactor.state_current
      ? "État valide pour la période de référence"
      : "Dernier état connu (période actuelle non confirmée)";

    const marker = L.marker(coords, {
      icon,
      title: `${name} — ${mw} MW`,
      alt: `${name}, ${state[1]}, ${mw} mégawatts`,
      keyboard: true
    }).addTo(map);

    marker.bindTooltip(`${name} · ${mw} MW`, { direction: "top" });
    const popup = document.createElement("div");
    popup.className = "parc-popup";
    const title = document.createElement("strong");
    title.textContent = name;
    const detail = document.createElement("p");
    detail.textContent = `${mw} MW · ${state[1]}`;
    const validity = document.createElement("small");
    validity.textContent = status;
    popup.append(title, detail, validity);
    marker.bindPopup(popup);
  }

  
  function validateData(data) {

    // Structure générale du fichier
    if (!data || typeof data !== "object" ||
        Array.isArray(data)) {
      throw new Error("Structure JSON invalide");
    }

    if (data.version !== 1) {
      throw new Error("Version JSON non prise en charge");
    }

    // Horodatages
    for (const field of ["power_at", "generated_at"]) {
      if (typeof data[field] !== "string" ||
          !Number.isFinite(Date.parse(data[field]))) {
        throw new Error(`Horodatage invalide : ${field}`);
      }
    }

    // Indicateur de démonstration
    if (typeof data.demo !== "boolean") {
      throw new Error("Indicateur demo invalide");
    }

    // Liste des réacteurs
    if (!data.reactors ||
        typeof data.reactors !== "object" ||
        Array.isArray(data.reactors)) {
      throw new Error("Liste des réacteurs invalide");
    }

    const entries = Object.entries(data.reactors);

    if (entries.length !== 57) {
      throw new Error(
        `Nombre de réacteurs incorrect : ${entries.length}/57`
      );
    }

    // Vérification individuelle des réacteurs
    for (const [name, reactor] of entries) {

      if (!/\s+\d+$/.test(name) ||
          !Object.hasOwn(SITES, siteName(name))) {
        throw new Error(`Réacteur inconnu : ${name}`);
      }

      if (!reactor || typeof reactor !== "object" ||
          Array.isArray(reactor)) {
        throw new Error(`Données invalides pour ${name}`);
      }

      if (typeof reactor.state !== "string" ||
          !Object.hasOwn(STATES, reactor.state)) {
        throw new Error(`État invalide pour ${name}`);
      }

      if (typeof reactor.state_current !== "boolean") {
        throw new Error(`Indicateur de fraîcheur invalide pour ${name}`);
      }

      if (!Number.isFinite(reactor.power_mw)) {
        throw new Error(`Puissance invalide pour ${name}`);
      }

    }

    return entries;
  }


  async function init() {
    const mapEl = document.getElementById("parc-map");
    if (!mapEl) return;
    const message = document.getElementById("parc-message");

    if (typeof L === "undefined") {
      message.textContent = "Impossible de charger la bibliothèque cartographique.";
      return;
    }

    const map = L.map(mapEl, {
      scrollWheelZoom: false, 
      zoomControl: true
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; contributeurs <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>",
      maxZoom: 17
    }).addTo(map);
    map.fitBounds(L.latLngBounds(Object.values(SITES)), {
      padding: [35, 35]
    });

    try {
      const response = await fetch(API_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

	  const data = await response.json();
	  const entries = validateData(data);

      const total = entries.reduce((sum, [, r]) => sum + r.power_mw, 0);
      document.getElementById("parc-total").textContent =
        `${fmtNumber.format(total)} MW`;
      document.getElementById("parc-nb").textContent =
        `${entries.length} réacteurs · ${Object.keys(SITES).length} sites`;
      document.getElementById("parc-date").textContent =
        formatDate(data.power_at);
      document.getElementById("parc-generated").textContent =
        `Fichier publié le ${formatDate(data.generated_at)}`;
      document.getElementById("parc-demo").hidden = !data.demo;

      const groups = new Map();
      for (const [name, reactor] of entries) {
        const site = siteName(name);
        if (!SITES[site]) throw new Error(`Site inconnu : ${site}`);
        if (!groups.has(site)) groups.set(site, []);
        groups.get(site).push([name, reactor]);
      }
      for (const [, reactors] of groups) {
        reactors.sort((a, b) =>
          reactorNumber(a[0]) - reactorNumber(b[0]));
        reactors.forEach(([name, reactor], index) => {
          createMarker(
            name, reactor, markerOffset(index, reactors.length), map
          );
        });
      }

      const oldStates = entries.filter(([, r]) => !r.state_current).length;
      const measuredAt = new Date(data.power_at).getTime();
      const ageHrs = (Date.now() - measuredAt) / 3600000;
      const notices = [];
      if (data.demo) notices.push("Données fictives de démonstration.");
      if (oldStates) notices.push(
        `${oldStates} état(s) issus d'une période antérieure.`
      );
      if (Number.isFinite(ageHrs) && ageHrs > 3) notices.push(
        "Attention : la dernière période de mesure est ancienne."
      );
      message.textContent = notices.length
        ? notices.join(" ")
        : "Données chargées depuis le fichier public R2.";
      message.classList.toggle("parc-message-warning", notices.length > 0);
    } catch (error) {
      message.textContent = `Impossible de charger la carte : ${error.message}`;
      message.classList.add("parc-message-error");
      console.error("Carte des réacteurs :", error);
    }
	initAnimationControl();
  }

  function initAnimationControl() {

    const checkbox = document.getElementById("reactor-animations");

    if (!checkbox) return;

    checkbox.checked = !window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    function updateAnimations() {

        const animations = document.getAnimations()
            .filter(a => a.animationName?.startsWith("parc-"));

        for (const animation of animations) {

            if (checkbox.checked) {
                animation.play();
            } else {
                animation.pause();
            }

        }
    }

    checkbox.addEventListener("change", updateAnimations);

    updateAnimations();
}

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
