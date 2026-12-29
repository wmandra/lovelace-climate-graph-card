// climate-graph-card
// One card for a thermostat: a header (indoor / outdoor temperature), a
// temperature history graph, and controls (target temperature and HVAC mode).
// Replaces the climate_main / climate_bedrooms decluttering templates, which
// stack mushroom-template-card, config-template-card + mini-graph-card and
// mushroom-climate-card.
//
// Minimal config: only the climate entity.
//
//   type: custom:climate-graph-card
//   entity: climate.main
//
// That plots the thermostat's current_temperature and shows the controls.
// Full config:
//
//   type: custom:climate-graph-card
//   entity: climate.main                       # required, the main entity
//   primary_temperature_entity: sensor.xxx     # optional: replaces the thermostat's
//                                              #   current_temperature for the header
//                                              #   tile and the primary line
//   secondary_temperature_entity: sensor.xxx   # optional: second tile and line
//   primary_name: Indoor
//   secondary_name: Outdoor
//   primary_temperature_icon: mdi:thermometer       # optional static icons; the
//   secondary_temperature_icon: mdi:weather-cloudy  #   primary default follows
//                                                   #   the HVAC mode
//   primary_temperature_icon_entity: sensor.xxx     # optional: use that entity's
//   secondary_temperature_icon_entity: sensor.xxx   #   `icon` attribute
//   show_header: true                          # each section can be hidden
//   show_graph: true
//   show_controls: true
//   show_state: false                          # header: the climate entity's
//                                              #   state (Heat, Off...) under the
//                                              #   first temperature's label
//   show_units: true                           # header: false shows 71.0, not 71.0 °F
//   temperature_size: 14                       # header temperature font size: px or a
//                                              #   CSS length (theme variable:
//                                              #   --climate-graph-card-temperature-size)
//   show_temperature_control: true             # controls: the target temperature
//                                              #   buttons; false keeps only the
//                                              #   mode buttons
//   hvac_modes: [heat_cool, heat, cool, 'off'] # buttons; default: the entity's
//                                              #   own modes
//   control_entities:                         # extra buttons in a row under the
//     - switch.shower_main_head               #   controls: an entity id or
//     - entity: switch.shower_rain_head       #   { entity, name, icon, tap_action }.
//       name: Rain head                       #   Tap toggles switches, lights, fans
//       icon: mdi:shower                      #   and input_booleans; anything else
//                                             #   opens more-info.
//   header_tap_action / graph_tap_action / control_tap_action:
//     action: more-info | navigate | perform-action | url | toggle | none
//     Each applies to its whole section (the controls' own buttons still do
//     their job). Default: more-info of the climate entity on the header,
//     none on the graph and the controls.
//
//   Graph:
//   hours_to_show: 24
//   points_per_hour: 0.5
//   line_width: 3               # in viewBox units: scales with the card width
//   height: 95                  # graph height in viewBox units: the graph keeps a
//                               #   500:height shape and scales with the card width
//   separate_axes: false        # true scales each line to the full graph height
//   fill: fade                  # fade | true | false
//   smoothing: true
//   animate: true               # draw-in on first render, primary line first
//   animation_duration: 1       # seconds per line
//   border_radius: 0 0 25px 25px  # CSS radius of the graph area: square top (it
//                                 #   joins the header), rounded bottom
//   update_interval: 300        # seconds between history refreshes
//   transparent: true           # no card background, shadow or border
//
//   Colors:
//   mode_colors:                # HVAC mode -> color; used for the primary line
//     heat: "#FF6F22"           #   and the active mode button (defaults shown)
//     cool: "#2196F3"
//     fan_only: "#029688"
//   primary_color: "#03a9f4"            # optional single color
//   primary_color_thresholds:           # optional bands, first `below` wins,
//     - { below: 55, color: "#B4A5B7" } #   an entry without `below` is the rest
//     - { color: "#E37575" }
//   secondary_color / secondary_color_thresholds: same for the second line
//
// Primary line color: mode color, then primary_color, then thresholds (the
// built-in indoor bands). Secondary line: secondary_color, then thresholds
// (the built-in outdoor bands). Both lines share one scale unless separate_axes
// is set.

const INDOOR_BANDS = [
  [55, "#B4A5B7"], [60, "#DBC9DE"], [66, "#ACDCF6"], [71, "#D2E5DE"],
  [75, "#FFE7A3"], [80, "#F7C48D"], [null, "#E37575"],
];
const OUTDOOR_BANDS = [
  [55, "#AC9CAF"], [60, "#D7C4DB"], [66, "#A3D9F5"], [71, "#CDE3DB"],
  [75, "#FFE599"], [80, "#F7BE81"], [null, "#E48F7B"],
];
const MODE_COLORS = { heat: "#FF6F22", cool: "#2196F3", fan_only: "#029688" };
const HVAC_ORDER = ["heat_cool", "auto", "heat", "cool", "dry", "fan_only", "off"];
const HVAC_ICONS = {
  off: "mdi:power",
  heat: "mdi:fire",
  cool: "mdi:snowflake",
  heat_cool: "mdi:sun-snowflake-variant",
  auto: "mdi:calendar-sync",
  dry: "mdi:water-percent",
  fan_only: "mdi:fan",
};
const HEADER_ICONS = { heat: "mdi:fire", cool: "mdi:snowflake", fan_only: "mdi:fan" };
const UNAVAILABLE = "var(--disabled-text-color, #8a8a8a)";
const SUPPORT_TARGET = 1;
const SUPPORT_RANGE = 2;

const toBands = (a) => a.map(([below, color]) => ({ below, color }));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = (v) => (v === null || v === undefined || v === "" ? NaN : parseFloat(v));

// Smooth path: each point gets control points along the line through its
// neighbours (smoothing 0.2). Peaks and dips stay rounded instead of flattening.
// Control points are kept inside [lo, hi] so the curve is never clipped.
function splinePath(p, lo, hi) {
  const SMOOTH = 0.2;
  const control = (cur, prev, next, reverse) => {
    const a = prev || cur;
    const b = next || cur;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) + (reverse ? Math.PI : 0);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * SMOOTH;
    const y = cur[1] + Math.sin(angle) * len;
    return [cur[0] + Math.cos(angle) * len, Math.min(hi, Math.max(lo, y))];
  };
  if (!p.length) return "";
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < p.length; i++) {
    const c1 = control(p[i - 1], p[i - 2], p[i]);
    const c2 = control(p[i], p[i - 1], p[i + 1], true);
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p[i][0]},${p[i][1]}`;
  }
  return d;
}
const linePath = (p) => p.map((q, i) => `${i ? "L" : "M"}${q[0]},${q[1]}`).join(" ");

/* A font size: a number of pixels or a CSS length (px, rem, em, pt, %, vw, vh, calc(), var()...). Returns the CSS
   value, or "" when it is not set. */
function tempSize(value) {
  if (value === undefined || value === null || value === "") return "";
  const bad = () =>
    new Error("temperature_size must be a number of pixels or a CSS length such as 18, \"1.2rem\" or \"calc(1rem + 2px)\"");
  if (typeof value === "number") {
    if (!(value > 0) || !Number.isFinite(value)) throw bad();
    return `${value}px`;
  }
  if (typeof value !== "string") throw bad();
  const t = value.trim();
  if (/^(?:\d+\.?\d*|\.\d+)$/.test(t)) {
    if (!(Number(t) > 0)) throw bad();
    return `${Number(t)}px`;
  }
  if (/^(?:\d+\.?\d*|\.\d+)(?:px|rem|em|pt|%|vw|vh|vmin|vmax|dvh|svh|lvh)$/.test(t) && parseFloat(t) > 0) return t;
  if (/^(?:calc|var|min|max|clamp)\(.+\)$/.test(t)) return t;
  throw bad();
}

const TOGGLE_DOMAINS = ["switch", "light", "fan", "input_boolean", "humidifier", "siren"];
const DOMAIN_ICONS = {
  switch: "mdi:toggle-switch-variant",
  light: "mdi:lightbulb",
  fan: "mdi:fan",
  input_boolean: "mdi:toggle-switch-variant",
  humidifier: "mdi:air-humidifier",
  siren: "mdi:bullhorn",
};

class ClimateGraphCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._uid = Math.random().toString(36).slice(2, 8);
    this._hist = {};
    this._fetched = 0;
    this._fetching = false;
    this._seen = [];
    this._drawn = false;
    this._animated = false;
    this._pending = null;
    this._timer = null;
  }

  // ------------------------------------------------------------------ config
  setConfig(config) {
    if (!config || typeof config.entity !== "string" || !config.entity.startsWith("climate.")) {
      throw new Error("entity is required and must be a climate entity");
    }
    const bands = (list, fallback, color) => {
      if (Array.isArray(list) && list.length) {
        return list.map((b) => ({
          below: b.below === undefined || b.below === null ? null : Number(b.below),
          color: b.color,
        }));
      }
      return color ? null : toBands(fallback);
    };
    tempSize(config.temperature_size);
    const extras = [];
    if (config.control_entities !== undefined && config.control_entities !== null) {
      if (!Array.isArray(config.control_entities)) throw new Error("control_entities must be a list");
      for (const it of config.control_entities) {
        const o = typeof it === "string" ? { entity: it } : it;
        if (!o || typeof o.entity !== "string" || !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(o.entity)) {
          throw new Error("control_entities: each item must be an entity id or an object with an 'entity'");
        }
        extras.push({ ...o });
      }
    }
    this._config = {
      show_header: true,
      show_graph: true,
      show_controls: true,
      show_state: false,
      show_temperature_control: true,
      show_units: true,
      primary_name: "Indoor",
      secondary_name: "Outdoor",
      hours_to_show: 24,
      points_per_hour: 0.5,
      line_width: 3,
      height: 95,
      separate_axes: false,
      fill: "fade",
      smoothing: true,
      animate: true,
      transparent: true,
      border_radius: "0 0 25px 25px",
      update_interval: 300,
      animation_duration: 1,
      ...config,
      control_entities: extras,
      mode_colors: { ...MODE_COLORS, ...(config.mode_colors || {}) },
      _pBands: bands(config.primary_color_thresholds, INDOOR_BANDS, config.primary_color),
      _sBands: bands(config.secondary_color_thresholds, OUTDOOR_BANDS, config.secondary_color),
    };
    this._hist = {};
    this._fetched = 0;
    this._drawn = false;
    this._animated = false;
    this._pending = null;
    this._seen = [];
    this._build();
    if (this._hass) this.hass = this._hass;
  }

  getCardSize() {
    const c = this._config;
    return (c.show_header ? 1 : 0) + (c.show_graph ? Math.max(1, Math.round(c.height / 60)) : 0) + (c.show_controls ? 1 : 0) + (c.control_entities.length ? 1 : 0) || 1;
  }

  getGridOptions() {
    const c = this._config;
    const rows =
      (c.show_header ? 1 : 0) +
      (c.show_graph ? Math.max(1, Math.round(c.height / 60)) : 0) +
      (c.show_controls ? 1 : 0) +
      (c.control_entities.length ? 1 : 0);
    return { columns: 12, rows: Math.max(1, rows) };
  }

  _two() {
    return !!this._config.secondary_temperature_entity;
  }

  // --------------------------------------------------------------------- DOM
  _build() {
    const c = this._config;
    const chrome = c.transparent ? "background:transparent;box-shadow:none;border:none;" : "";
    const header = c.show_header
      ? `<div class="header" style="grid-template-columns:repeat(${this._two() ? 2 : 1},minmax(0,1fr))">
           ${this._tile("primary", c.show_state)}${this._two() ? this._tile("secondary") : ""}</div>`
      : "";
    const graph = c.show_graph
      ? `<div class="graph"><svg viewBox="0 0 500 ${c.height}" preserveAspectRatio="none" role="img"></svg></div>`
      : "";
    const controls = c.show_controls
      ? `<div class="controls${c.show_temperature_control ? "" : " modes-only"}">${
          c.show_temperature_control ? '<div class="temp"></div>' : ""
        }<div class="modes"></div></div>`
      : "";
    const extras = c.control_entities.length
      ? `<div class="extras" style="grid-template-columns:repeat(${Math.min(c.control_entities.length, 2)},minmax(0,1fr))">${c.control_entities
          .map(
            (_, i) => `<button class="ext" data-i="${i}"><span class="shape"><ha-icon></ha-icon></span>
          <span class="info"><span class="p"></span><span class="s"></span></span></button>`
          )
          .join("")}</div>`
      : "";
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block}
        ha-card{${chrome}overflow:hidden;display:flex;flex-direction:column;gap:0}
        button{font:inherit;color:inherit;border:none;margin:0;padding:0;cursor:pointer;background:none;
          -webkit-tap-highlight-color:transparent}
        button:disabled{cursor:default;opacity:.4}
        .header{display:grid;gap:8px}
        .tile{display:flex;align-items:center;gap:10.5px;padding:12px 10.5px;min-width:0}
        .header.tap,.controls.tap{cursor:pointer}
        .shape{flex:none;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;
          justify-content:center;
          --mdc-icon-size:24px;color:rgb(var(--rgb-disabled,189,189,189))}
        .info{min-width:0;display:flex;flex-direction:column}
        .tile .p{font-size:var(--climate-graph-card-temperature-size,14px)}
        .p{font-size:14px;font-weight:500;letter-spacing:.1px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
          color:var(--primary-text-color)}
        .s{font-size:12px;font-weight:400;letter-spacing:.4px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
          color:var(--secondary-text-color)}
        .has-state .n:empty{display:none}
        .graph{border-radius:${esc(c.border_radius)};overflow:hidden}
        .graph.tap{cursor:pointer}
        .header:not(:last-child){margin-bottom:17px}
        .graph:not(:last-child){margin-bottom:8.5px}
        svg{display:block;width:100%;height:auto;aspect-ratio:500 / ${c.height}}
        .line{fill:none;stroke-linecap:round;stroke-linejoin:round}
        .area{stroke:none}
        .controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:29px;padding:0 10px 12px}
        .controls.modes-only{grid-template-columns:minmax(0,1fr)}
        .temp,.modes{display:flex;align-items:center;gap:10px;height:36px;min-width:0}
        .grp{flex:1;display:flex;align-items:center;justify-content:space-between;height:36px;min-width:0;
          border-radius:12px;background:rgba(var(--rgb-primary-text-color,255,255,255),.05);overflow:hidden}
        .grp button{flex:none;width:38px;height:36px;display:flex;align-items:center;justify-content:center;
          --mdc-icon-size:18px;color:var(--primary-text-color)}
        .val{flex:1;text-align:center;font-size:15px;font-weight:500;white-space:nowrap;color:var(--primary-text-color)}
        .modes button{flex:1;min-width:0;height:36px;border-radius:12px;display:flex;align-items:center;
          justify-content:center;--mdc-icon-size:20px;color:var(--primary-text-color);
          background:rgba(var(--rgb-primary-text-color,255,255,255),.05)}
        .modes button.on{color:var(--c);background:color-mix(in srgb,var(--c) 20%,transparent)}
        .extras{display:grid;gap:10px;padding:0 10px 12px}
        .ext{display:flex;align-items:center;justify-content:center;gap:8px;min-width:0;min-height:36px;padding:0 10px;
          border-radius:12px;color:var(--primary-text-color);
          background:rgba(var(--rgb-primary-text-color,255,255,255),.05)}
        .ext .info{min-width:0;display:flex;flex-direction:row;align-items:baseline;gap:6px;text-align:left}
        .ext .shape{flex:none;width:24px;height:24px;border-radius:0;--mdc-icon-size:20px;color:inherit}
        .ext.on{color:var(--c);background:color-mix(in srgb,var(--c) 20%,transparent)}
        .ext:disabled{cursor:default;opacity:.4}
      </style>
      <ha-card>${header}${graph}${controls}${extras}</ha-card>`;
    const root = this.shadowRoot;
    const size = tempSize(c.temperature_size);
    if (size) root.querySelector("ha-card").style.setProperty("--climate-graph-card-temperature-size", size);
    this._svg = root.querySelector("svg");
    const section = (sel, tap, fallback) => {
      const el = root.querySelector(sel);
      if (!el) return null;
      const action = tap || fallback;
      if (action && action.action !== "none") el.classList.add("tap");
      return { el, action };
    };
    const h = section(".header", c.header_tap_action, { action: "more-info" });
    if (h) h.el.addEventListener("click", () => this._act(h.action, c.entity));
    const g = section(".graph", c.graph_tap_action, null);
    if (g) g.el.addEventListener("click", () => this._act(g.action, c.entity));
    const k = section(".controls", c.control_tap_action, null);
    if (k) {
      // Only taps on the section itself, not on its buttons.
      k.el.addEventListener("click", (e) => {
        if (!e.target.closest("button")) this._act(k.action, c.entity);
      });
    }
    const ext = root.querySelector(".extras");
    if (ext) ext.addEventListener("click", (e) => this._extraClick(e));
    const temp = root.querySelector(".temp");
    if (temp) temp.addEventListener("click", (e) => this._tempClick(e));
    const modes = root.querySelector(".modes");
    if (modes) modes.addEventListener("click", (e) => this._modeClick(e));
  }

  _tile(role, withState) {
    return `<div class="tile${withState ? " has-state" : ""}" data-role="${role}"><div class="shape"><ha-icon></ha-icon></div>
      <div class="info"><div class="p"></div><div class="s n"></div>${withState ? '<div class="s st"></div>' : ""}</div></div>`;
  }

  // ----------------------------------------------------------------- actions
  _act(tap, entity) {
    if (!tap || tap.action === "none") return;
    this.dispatchEvent(
      new CustomEvent("hass-action", {
        detail: { config: { entity, tap_action: { entity, ...tap } }, action: "tap" },
        bubbles: true,
        composed: true,
      })
    );
  }

  _extraClick(e) {
    const b = e.target.closest("button[data-i]");
    if (!b || b.disabled) return;
    const it = this._config.control_entities[Number(b.dataset.i)];
    if (!it) return;
    if (it.tap_action) return this._act(it.tap_action, it.entity);
    if (TOGGLE_DOMAINS.includes(it.entity.split(".")[0])) {
      this._hass.callService("homeassistant", "toggle", { entity_id: it.entity });
    } else {
      this._act({ action: "more-info" }, it.entity);
    }
  }

  _modeClick(e) {
    const b = e.target.closest("button[data-mode]");
    if (!b || b.disabled) return;
    this._hass.callService("climate", "set_hvac_mode", {
      entity_id: this._config.entity,
      hvac_mode: b.dataset.mode,
    });
  }

  _tempClick(e) {
    const b = e.target.closest("button[data-dir]");
    const clim = this._clim();
    if (!b || b.disabled || !clim) return;
    const a = clim.attributes;
    const step = num(a.target_temp_step) || (this._unit() === "°F" ? 1 : 0.5);
    const lo = Number.isFinite(num(a.min_temp)) ? num(a.min_temp) : -Infinity;
    const hi = Number.isFinite(num(a.max_temp)) ? num(a.max_temp) : Infinity;
    const cur = this._targets(clim);
    const which = b.dataset.which;
    const dir = b.dataset.dir === "inc" ? 1 : -1;
    const next = { ...cur, ...(this._pending || {}) };
    let v = next[which] + dir * step;
    v = Math.round(v / step) * step;
    v = Math.min(hi, Math.max(lo, v));
    if (which === "low" && next.high !== undefined) v = Math.min(v, next.high - step);
    if (which === "high" && next.low !== undefined) v = Math.max(v, next.low + step);
    next[which] = Math.round(v * 100) / 100;
    this._pending = next;
    this._renderControls();
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      const p = this._pending;
      this._pending = null;
      if (!p) return;
      const data = { entity_id: this._config.entity };
      if (p.temp !== undefined) data.temperature = p.temp;
      if (p.low !== undefined) data.target_temp_low = p.low;
      if (p.high !== undefined) data.target_temp_high = p.high;
      this._hass.callService("climate", "set_temperature", data);
      this._renderControls();
    }, 1000);
  }

  // ------------------------------------------------------------------- state
  _clim() {
    return this._hass && this._hass.states[this._config.entity];
  }

  _unit() {
    const t = this._config.primary_temperature_entity && this._hass.states[this._config.primary_temperature_entity];
    return (
      (t && t.attributes.unit_of_measurement) ||
      (this._hass.config && this._hass.config.unit_system && this._hass.config.unit_system.temperature) ||
      "°F"
    );
  }

  _targets(clim) {
    const a = clim.attributes;
    if (clim.state === "heat_cool" && num(a.target_temp_low) === num(a.target_temp_low) && num(a.target_temp_high) === num(a.target_temp_high)) {
      return { low: num(a.target_temp_low), high: num(a.target_temp_high) };
    }
    return { temp: num(a.temperature) };
  }

  // The two plotted / displayed temperatures.
  _defs() {
    const c = this._config;
    const d = [
      c.primary_temperature_entity
        ? { role: "primary", entity: c.primary_temperature_entity }
        : { role: "primary", entity: c.entity, attr: "current_temperature" },
    ];
    if (this._two()) d.push({ role: "secondary", entity: c.secondary_temperature_entity });
    return d;
  }

  _value(def) {
    const st = this._hass.states[def.entity];
    if (!st) return NaN;
    return num(def.attr ? st.attributes[def.attr] : st.state);
  }

  _fmt(v, unit) {
    if (!Number.isFinite(v)) return "—";
    return this._config.show_units ? `${v.toFixed(1)} ${unit}` : v.toFixed(1);
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const c = this._config;
    const ids = [c.entity, c.primary_temperature_entity, c.secondary_temperature_entity, c.primary_temperature_icon_entity, c.secondary_temperature_icon_entity, ...c.control_entities.map((x) => x.entity)].filter(Boolean);
    const now = ids.map((id) => hass.states[id]);
    const changed = !this._seen.length || now.some((st, i) => st !== this._seen[i]);
    this._seen = now;
    if (changed) {
      this._renderHeader();
      this._renderControls();
      this._renderExtras();
      if (this._drawn) this._draw();
    }
    if (c.show_graph && !this._fetching && (Date.now() - this._fetched) / 1000 >= c.update_interval) this._fetch();
  }

  // ------------------------------------------------------------------ header
  _renderHeader() {
    const c = this._config;
    if (!c.show_header) return;
    const clim = this._clim();
    const unit = this._unit();
    const defs = this._defs();
    const tiles = this.shadowRoot.querySelectorAll(".tile");
    const mode = clim ? clim.state : "";
    const sec = c.secondary_temperature_entity && this._hass.states[c.secondary_temperature_entity];
    const iconEnt = c.secondary_temperature_icon_entity && this._hass.states[c.secondary_temperature_icon_entity];
    const pIconEnt = c.primary_temperature_icon_entity && this._hass.states[c.primary_temperature_icon_entity];
    const rows = [
      {
        icon:
          c.primary_temperature_icon ||
          (pIconEnt && pIconEnt.attributes.icon) ||
          HEADER_ICONS[mode] ||
          "mdi:thermometer",
        p: this._fmt(this._value(defs[0]), unit),
        s: c.primary_name,
      },
    ];
    if (defs[1]) {
      rows.push({
        icon:
          c.secondary_temperature_icon ||
          (iconEnt && iconEnt.attributes.icon) ||
          (sec && sec.attributes.icon) ||
          "mdi:thermometer",
        p: this._fmt(this._value(defs[1]), (sec && sec.attributes.unit_of_measurement) || unit),
        s: c.secondary_name,
      });
    }
    tiles.forEach((el, i) => {
      const r = rows[i];
      if (!r) return;
      el.querySelector(".p").textContent = r.p;
      el.querySelector(".n").textContent = r.s;
      const st = el.querySelector(".st");
      if (st) st.textContent = this._stateText(clim);
      el.querySelector("ha-icon").setAttribute("icon", r.icon);
    });
  }

  _stateText(clim) {
    if (!clim) return "";
    const h = this._hass;
    if (typeof h.formatEntityState === "function") {
      try {
        return h.formatEntityState(clim);
      } catch (e) {
        // fall through to the raw state
      }
    }
    const raw = String(clim.state).replace(/_/g, " ");
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  // ---------------------------------------------------------------- controls
  _modeColor(mode) {
    return this._config.mode_colors[mode] || (mode === "off" ? "var(--disabled-text-color)" : "var(--primary-color)");
  }

  _renderControls() {
    const c = this._config;
    if (!c.show_controls) return;
    const clim = this._clim();
    const temp = this.shadowRoot.querySelector(".temp");
    const modes = this.shadowRoot.querySelector(".modes");
    if (!clim) {
      if (temp) temp.innerHTML = "";
      modes.innerHTML = "";
      return;
    }
    const a = clim.attributes;
    const off = clim.state === "unavailable" || clim.state === "unknown";
    const feat = Number(a.supported_features) || 0;
    const tgt = { ...this._targets(clim), ...(this._pending || {}) };
    const unitless = (v) => (Number.isFinite(v) ? String(Math.round(v * 10) / 10) : "—");
    let html = "";
    if (temp && (feat & (SUPPORT_TARGET | SUPPORT_RANGE) || Object.values(tgt).some(Number.isFinite))) {
      const grp = (which, color) => {
        const v = tgt[which];
        const dis = off || !Number.isFinite(v) ? "disabled" : "";
        return `<div class="grp" style="--c:${color}">
          <button data-dir="dec" data-which="${which}" aria-label="Decrease" ${dis}><ha-icon icon="mdi:minus"></ha-icon></button>
          <span class="val">${unitless(v)}</span>
          <button data-dir="inc" data-which="${which}" aria-label="Increase" ${dis}><ha-icon icon="mdi:plus"></ha-icon></button></div>`;
      };
      html =
        tgt.temp !== undefined
          ? grp("temp", this._modeColor(clim.state))
          : grp("low", this._modeColor("heat")) + grp("high", this._modeColor("cool"));
    }
    if (temp && temp.innerHTML !== html) temp.innerHTML = html;
    const supported = Array.isArray(a.hvac_modes) ? a.hvac_modes : [];
    const list = c.hvac_modes
      ? c.hvac_modes
      : [...HVAC_ORDER.filter((m) => supported.includes(m)), ...supported.filter((m) => !HVAC_ORDER.includes(m))];
    const mhtml = list
      .map(
        (m) => `<button data-mode="${esc(m)}" class="${clim.state === m ? "on" : ""}" aria-label="${esc(m)}"
          style="--c:${this._modeColor(m)}" ${off ? "disabled" : ""}>
          <ha-icon icon="${HVAC_ICONS[m] || "mdi:thermostat"}"></ha-icon></button>`
      )
      .join("");
    if (modes.innerHTML !== mhtml) modes.innerHTML = mhtml;
  }

  _renderExtras() {
    const root = this.shadowRoot;
    this._config.control_entities.forEach((it, i) => {
      const b = root.querySelector(`.ext[data-i="${i}"]`);
      if (!b) return;
      const st = this._hass.states[it.entity];
      const domain = it.entity.split(".")[0];
      const name = it.name !== undefined ? it.name : (st && st.attributes.friendly_name) || it.entity;
      const icon = it.icon || (st && st.attributes.icon) || DOMAIN_ICONS[domain] || "mdi:circle-outline";
      let text = "";
      if (st) text = this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state.charAt(0).toUpperCase() + st.state.slice(1);
      const on = !!st && st.state === "on";
      const dead = !st || st.state === "unavailable";
      b.classList.toggle("on", on);
      b.style.setProperty("--c", "var(--state-active-color, var(--primary-color))");
      b.disabled = dead && !it.tap_action;
      const ic = b.querySelector("ha-icon");
      if (ic.getAttribute("icon") !== icon) ic.setAttribute("icon", icon);
      b.querySelector(".p").textContent = name;
      b.querySelector(".s").textContent = text;
    });
  }

  // ------------------------------------------------------------------- graph
  async _fetch() {
    this._fetching = true;
    this._fetched = Date.now();
    try {
      const c = this._config;
      const end = new Date();
      const start = new Date(end.getTime() - c.hours_to_show * 3600e3);
      const defs = this._defs();
      const base = {
        type: "history/history_during_period",
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        include_start_time_state: true,
        significant_changes_only: false,
      };
      const calls = [];
      const plain = defs.filter((d) => !d.attr).map((d) => d.entity);
      const withAttr = defs.filter((d) => d.attr).map((d) => d.entity);
      if (plain.length) calls.push(this._hass.callWS({ ...base, entity_ids: plain, minimal_response: true, no_attributes: true }));
      if (withAttr.length) calls.push(this._hass.callWS({ ...base, entity_ids: withAttr, minimal_response: false, no_attributes: false }));
      const results = await Promise.all(calls);
      const merged = Object.assign({}, ...results);
      const hist = {};
      for (const d of defs) {
        const key = d.entity + "|" + (d.attr || "");
        hist[key] = (merged[d.entity] || [])
          .map((e) => {
            const raw = e.lu !== undefined ? e.lu * 1000 : Date.parse(e.last_updated || e.last_changed);
            const t = Number.isFinite(raw) ? raw : start.getTime();
            const attrs = e.a || e.attributes || {};
            const v = d.attr ? num(attrs[d.attr]) : num(e.s !== undefined ? e.s : e.state);
            return { t: Math.max(t, start.getTime()), v };
          })
          .filter((e) => Number.isFinite(e.v))
          .sort((a, b) => a.t - b.t);
      }
      this._hist = hist;
      this._start = start.getTime();
      this._end = end.getTime();
      this._draw();
    } catch (err) {
      console.warn("climate-graph-card: history request failed", err);
    } finally {
      this._fetching = false;
    }
  }

  // Time-weighted average of the step function `ev` over [a, b].
  _avg(ev, a, b) {
    let sum = 0;
    let t = a;
    let v = null;
    let i = 0;
    while (i < ev.length && ev[i].t <= a) v = ev[i++].v;
    if (v === null) v = ev.length ? ev[0].v : NaN;
    while (i < ev.length && ev[i].t < b) {
      sum += v * (ev[i].t - t);
      t = ev[i].t;
      v = ev[i].v;
      i++;
    }
    sum += v * (b - t);
    return b > a ? sum / (b - a) : v;
  }

  _points(def) {
    const c = this._config;
    const ev = this._hist[def.entity + "|" + (def.attr || "")] || [];
    const n = Math.max(2, Math.ceil(c.hours_to_show * c.points_per_hour));
    const span = (this._end - this._start) / n;
    const vals = [];
    for (let i = 0; i < n; i++) vals.push(this._avg(ev, this._start + i * span, this._start + (i + 1) * span));
    return vals.filter(Number.isFinite).length >= 2 ? vals : [];
  }

  // Left-to-right reveal, one line after the other (ease-out), driven from JS so
  // it behaves the same in every browser.
  _reveal(rects, width, dur) {
    const start = performance.now();
    const step = (now) => {
      let more = false;
      rects.forEach((r) => {
        const t = Math.min(1, Math.max(0, (now - start - Number(r.dataset.delay) * 1000) / (dur * 1000)));
        r.setAttribute("width", width * (1 - (1 - t) * (1 - t)));
        if (t < 1) more = true;
      });
      if (more) this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  disconnectedCallback() {
    cancelAnimationFrame(this._raf);
  }

  _lineColor(def) {
    const c = this._config;
    const val = this._value(def);
    let color;
    let bands;
    if (def.role === "primary") {
      const clim = this._clim();
      if (clim && c.mode_colors[clim.state]) return c.mode_colors[clim.state];
      color = c.primary_color;
      bands = c._pBands;
    } else {
      color = c.secondary_color;
      bands = c._sBands;
    }
    if (color) return color;
    if (!Number.isFinite(val)) return UNAVAILABLE;
    for (const b of bands) if (b.below === null || val < b.below) return b.color;
    return bands[bands.length - 1].color;
  }

  _draw() {
    const c = this._config;
    if (!c.show_graph || !this._svg || this._end === undefined) return;
    this._drawn = true;
    cancelAnimationFrame(this._raf);
    const H = c.height;
    const W = 500;
    const pad = c.line_width / 2 + 1;
    const data = this._defs().map((d) => ({ d, v: this._points(d) }));
    const bounds = {};
    const drawn = data.filter((x) => x.v.length);
    if (c.separate_axes) {
      drawn.forEach((x) => (bounds[x.d.role] = [Math.min(...x.v), Math.max(...x.v)]));
    } else if (drawn.length) {
      const all = drawn.flatMap((x) => x.v);
      bounds.all = [Math.min(...all), Math.max(...all)];
    }
    let defs = "";
    let body = "";
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = c.animate && !this._animated && !reduced;
    const dur = Number(c.animation_duration) || 1;
    let order = 0;
    data.forEach(({ d, v }, i) => {
      if (!v.length) return;
      let shapes = "";
      const [lo, hi] = bounds[c.separate_axes ? d.role : "all"];
      const rng = hi - lo;
      const pts = v.map((val, k) => {
        const f = rng > 0 ? (val - lo) / rng : 0.5;
        return [(k / (v.length - 1)) * W, pad + (1 - f) * (H - 2 * pad)];
      });
      const color = this._lineColor(d);
      const line = c.smoothing ? splinePath(pts, pad, H - pad) : linePath(pts);
      const gid = `g${this._uid}${i}`;
      if (c.fill && c.fill !== "false") {
        const fade = c.fill === "fade";
        defs += `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">
          <stop offset="0" stop-color="${color}" stop-opacity="${fade ? 0.4 : 0.15}"/>
          <stop offset="1" stop-color="${color}" stop-opacity="${fade ? 0 : 0.15}"/></linearGradient>`;
        shapes += `<path class="area" fill="url(#${gid})" d="${line} L${W},${H} L0,${H} Z"/>`;
      }
      shapes += `<path class="line" stroke="${color}" stroke-width="${c.line_width}" d="${line}"/>`;
      if (animate) {
        // Left-to-right reveal; each line starts when the previous one is done.
        const cid = `c${this._uid}${i}`;
        defs += `<clipPath id="${cid}"><rect x="0" y="0" width="0" height="${H}"
          data-delay="${order * dur}"/></clipPath>`;
        body += `<g clip-path="url(#${cid})">${shapes}</g>`;
        order += 1;
      } else {
        body += shapes;
      }
    });
    this._svg.innerHTML = `<defs>${defs}</defs>${body}`;
    if (animate && body) {
      this._animated = true;
      this._reveal([...this._svg.querySelectorAll("clipPath rect")], W, dur);
    }
  }

  // ------------------------------------------------------------ editor hooks
  static getConfigForm() {
    const labels = {
      entity: "Thermostat",
      primary_temperature_entity: "First temperature sensor",
      secondary_temperature_entity: "Second temperature sensor",
      primary_name: "First label",
      secondary_name: "Second label",
      primary_temperature_icon: "First icon",
      secondary_temperature_icon: "Second icon",
      primary_temperature_icon_entity: "First icon from entity",
      secondary_temperature_icon_entity: "Second icon from entity",
      show_header: "Show the temperatures",
      show_graph: "Show the graph",
      show_controls: "Show the controls",
      show_state: "Show the thermostat state",
      show_temperature_control: "Show the target temperature buttons",
      show_units: "Show units",
      hvac_modes: "Mode buttons",
      control_entities: "Extra buttons",
      hours_to_show: "Hours to show",
      points_per_hour: "Points per hour",
      update_interval: "Refresh every (seconds)",
      separate_axes: "Separate scales",
      fill: "Fill under the lines",
      smoothing: "Smooth lines",
      animate: "Draw-in animation",
      animation_duration: "Animation seconds per line",
      temperature_size: "Temperature size",
      transparent: "No card background",
      height: "Graph height",
      line_width: "Line width",
      border_radius: "Graph corner radius",
      mode_colors: "Colors per HVAC mode",
      primary_color: "First line color",
      secondary_color: "Second line color",
      primary_color_thresholds: "First line color bands",
      secondary_color_thresholds: "Second line color bands",
      header_tap_action: "Header tap action",
      graph_tap_action: "Graph tap action",
      control_tap_action: "Controls tap action",
    };
    const helpers = {
      primary_temperature_entity: "Replaces the thermostat's own reading for the first tile and line.",
      secondary_temperature_entity: "Adds a second tile and line, such as an outdoor sensor.",
      primary_name: "Default: Indoor. Empty text hides the label.",
      secondary_name: "Default: Outdoor.",
      primary_temperature_icon: "A fixed icon. Default: follows the HVAC mode.",
      secondary_temperature_icon: "A fixed icon. Default: mdi:thermometer.",
      primary_temperature_icon_entity: "Use this entity's own icon, such as a weather condition.",
      secondary_temperature_icon_entity: "Use this entity's own icon, such as a weather condition.",
      show_state: "Show Heat, Off and so on in the first tile.",
      show_temperature_control: "Off keeps only the mode buttons.",
      hvac_modes: "Which mode buttons to show. Leave empty for all the thermostat's modes. Use YAML to put them in a particular order.",
      control_entities: "YAML list of extra buttons under the controls: an entity id, or entity, name, icon and tap_action.",
      hours_to_show: "Default: 24.",
      points_per_hour: "Averaging resolution. Default: 0.5.",
      update_interval: "Default: 300.",
      separate_axes: "Scale each line to the full graph height instead of sharing one scale.",
      fill: "Default: fade.",
      animation_duration: "Default: 1.",
      temperature_size: "Pixels or a CSS length such as 1.5rem. Default: 14.",
      transparent: "On removes the card background, shadow and border. Default: on.",
      height: "In drawing units: the graph keeps a 500 by height shape and scales with the card width. Default: 95.",
      line_width: "In the same drawing units. Default: 3.",
      border_radius: "CSS radius of the graph area. Default: 0 0 25px 25px.",
      mode_colors: "YAML map of HVAC mode to color, for example heat: '#FF6F22'.",
      primary_color: "One color for the first line. The mode color wins over it.",
      secondary_color: "One color for the second line.",
      primary_color_thresholds: "YAML list of bands: the first whose below is above the value wins, and an entry without below covers the rest. The built-in bands assume Fahrenheit.",
      secondary_color_thresholds: "YAML list of bands, as for the first line.",
    };
    const bool = (name) => ({ name, selector: { boolean: {} } });
    const num = (name, min, max, extra = {}) => ({ name, selector: { number: { min, max, mode: "box", ...extra } } });
    const group = (name, title, icon, schema) => ({ type: "expandable", name, title, icon, flatten: true, schema });
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { domain: "climate" } } },
        { name: "primary_temperature_entity", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
        { name: "secondary_temperature_entity", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
        { name: "primary_name", selector: { text: {} } },
        { name: "secondary_name", selector: { text: {} } },
        group("content", "Content", "mdi:text", [
          { name: "primary_temperature_icon", selector: { icon: {} } },
          { name: "secondary_temperature_icon", selector: { icon: {} } },
          { name: "primary_temperature_icon_entity", selector: { entity: {} } },
          { name: "secondary_temperature_icon_entity", selector: { entity: {} } },
        ]),
        group("features", "Features", "mdi:tune-variant", [
          bool("show_header"),
          bool("show_graph"),
          bool("show_controls"),
          bool("show_state"),
          bool("show_temperature_control"),
          bool("show_units"),
          {
            name: "hvac_modes",
            selector: {
              select: {
                multiple: true,
                mode: "dropdown",
                options: [
                  { value: "off", label: "Off" },
                  { value: "heat", label: "Heat" },
                  { value: "cool", label: "Cool" },
                  { value: "heat_cool", label: "Heat/Cool" },
                  { value: "auto", label: "Auto" },
                  { value: "dry", label: "Dry" },
                  { value: "fan_only", label: "Fan only" },
                ],
              },
            },
          },
          { name: "control_entities", selector: { object: {} } },
        ]),
        group("graph", "Graph", "mdi:chart-line", [
          num("hours_to_show", 1, 168),
          num("points_per_hour", 0.1, 60, { step: 0.1 }),
          num("update_interval", 10, 86400, { unit_of_measurement: "s" }),
          bool("separate_axes"),
          {
            name: "fill",
            selector: {
              select: {
                mode: "dropdown",
                options: [
                  { value: "fade", label: "Fade" },
                  { value: "true", label: "Solid" },
                  { value: "false", label: "None" },
                ],
              },
            },
          },
          bool("smoothing"),
          bool("animate"),
          num("animation_duration", 0, 10, { step: 0.1, unit_of_measurement: "s" }),
        ]),
        group("appearance", "Appearance", "mdi:palette-outline", [
          { name: "temperature_size", selector: { text: {} } },
          bool("transparent"),
          num("height", 20, 400),
          num("line_width", 1, 20, { step: 0.5 }),
          { name: "border_radius", selector: { text: {} } },
        ]),
        group("colors", "Colors", "mdi:palette", [
          { name: "primary_color", selector: { ui_color: {} } },
          { name: "secondary_color", selector: { ui_color: {} } },
          { name: "mode_colors", selector: { object: {} } },
          { name: "primary_color_thresholds", selector: { object: {} } },
          { name: "secondary_color_thresholds", selector: { object: {} } },
        ]),
        group("interactions", "Interactions", "mdi:gesture-tap", [
          { name: "header_tap_action", selector: { ui_action: {} } },
          { name: "graph_tap_action", selector: { ui_action: {} } },
          { name: "control_tap_action", selector: { ui_action: {} } },
        ]),
      ],
      computeLabel: (item) => labels[item.name] || (item.name ? item.name.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase()) : ""),
      computeHelper: (item) => helpers[item.name],
    };
  }

  /* The card picker previews the card with the first thermostat. */
  static getStubConfig(hass) {
    const ids = Object.keys((hass && hass.states) || {}).filter((id) => id.startsWith("climate.")).sort();
    const withTemp = ids.find((id) => {
      const a = hass.states[id].attributes || {};
      return a.current_temperature !== undefined && a.current_temperature !== null;
    });
    return { entity: withTemp || ids[0] || "" };
  }
}

if (!customElements.get("climate-graph-card")) {
  customElements.define("climate-graph-card", ClimateGraphCard);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "climate-graph-card",
  name: "Climate Graph Card",
  description: "Thermostat header, temperature history graph and controls in one card.",
  preview: true,
});
