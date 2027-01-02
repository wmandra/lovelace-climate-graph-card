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
//   show_state_when_off: false                 # header: while the thermostat is off, the
//                                              #   first tile shows its state (Off) in place
//                                              #   of the temperature
//   show_units: true                           # header: false shows 71.0, not 71.0 °F
//   temperature_size: 14                       # header temperature font size: px or a
//                                              #   CSS length (theme variable:
//                                              #   --climate-graph-card-temperature-size)
//   temperature_step: 0.5                      # size of one + / - press. Default: the
//                                              #   entity's target_temp_step, else 1 °F / 0.5 °C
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
//                                             #   style: toggle on an item shows a switch
//                                             #   at the right of the header instead.
//
//   Layout (all default to the original look):
//   style: thermostat           # preset: the four options below, each still changeable
//   header_style: tiles         # tiles | text (one line: "Label: 68.0 °F")
//   target_style: buttons       # buttons | stacked (big value, chevrons above and below)
//   mode_style: compact         # compact (icons) | labeled (icon and the mode's name)
//   mode_active: tint           # tint | solid (the active mode button filled with its color)
//   mode_labels:                # text for labeled mode buttons; others keep HA's names
//     heat_cool: Auto
//   mode_icons:                 # icon per mode; others keep the defaults
//     heat_cool: mdi:autorenew
//   (the order of the buttons is the order of hvac_modes)
//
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
//   border_radius: 0 0 24px 24px  # CSS radius of the graph area: square top (it
//                                 #   joins the header), rounded bottom (theme variable:
//                                 #   --climate-graph-card-graph-border-radius)
//   update_interval: 300        # seconds between history refreshes
//   transparent: true           # no card background, shadow or border
//
//   Colors:
//   mode_colors:                # HVAC mode -> color; used for the primary line
//     heat: "#FF6F22"           #   and the active mode button. Default: the card's theme
//     cool: "#2196F3"           #   variable (--climate-graph-card-mode-heat-color ...),
//     fan_only: "#029688"       #   then Home Assistant's --state-climate-*-color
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
/* Mode colors: a card option wins, then the card's theme variable, then Home Assistant's own state color. The line
   takes the mode color only in these modes (or in any mode the card's mode_colors names). */
const LINE_MODES = ["heat", "cool", "fan_only"];
const MODE_FALLBACK = {
  heat: "#FF6F22",
  cool: "#2196F3",
  fan_only: "#029688",
  auto: "#4caf50",
  dry: "#ff9800",
  heat_cool: "var(--primary-color)",
  off: "var(--disabled-text-color)",
};
const modeVar = (m) =>
  `var(--climate-graph-card-mode-${m.replace(/_/g, "-")}-color, var(--state-climate-${m}-color, ${MODE_FALLBACK[m] || "var(--primary-color)"}))`;
// Icon color of a toggle, in the order Home Assistant looks up state colors: domain + device class + state, domain
// + state, domain active/inactive, then the global active/inactive. A card variable comes first.
function stateIconColor(domain, st, on) {
  const state = st ? st.state : on ? "on" : "off";
  const dc = st && st.attributes && st.attributes.device_class;
  const kind = on ? "active" : "inactive";
  const own = on ? "--climate-graph-card-toggle-icon-on-color" : "--climate-graph-card-toggle-icon-color";
  const names = [own];
  if (dc) names.push(`--state-${domain}-${dc}-${state}-color`);
  names.push(`--state-${domain}-${state}-color`, `--state-${domain}-${kind}-color`, `--state-${kind}-color`);
  return names.reduceRight((acc, n) => (acc ? `var(${n},${acc})` : `var(${n})`), "");
}

const PRESETS = {
  thermostat: { header_style: "text", target_style: "stacked", mode_style: "labeled", mode_active: "solid" },
};
const CHOICES = {
  header_style: ["tiles", "text"],
  target_style: ["buttons", "stacked"],
  mode_style: ["compact", "labeled"],
  mode_active: ["tint", "solid"],
};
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
const UNAVAILABLE = "var(--climate-graph-card-unavailable-color, var(--disabled-text-color, #8a8a8a))";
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
    this._sent = null;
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
    if (config.temperature_step !== undefined && config.temperature_step !== null && !(num(config.temperature_step) > 0)) {
      throw new Error("temperature_step must be a number above 0, for example 0.5");
    }
    if (config.style !== undefined && config.style !== "default" && !PRESETS[config.style]) {
      throw new Error(`style must be one of: default, ${Object.keys(PRESETS).join(", ")}`);
    }
    const preset = PRESETS[config.style] || {};
    if (config.mode_labels !== undefined && config.mode_labels !== null) {
      const ml = config.mode_labels;
      if (typeof ml !== "object" || Array.isArray(ml) || Object.values(ml).some((v) => typeof v !== "string")) {
        throw new Error("mode_labels must map an HVAC mode to text, for example heat_cool: Auto");
      }
    }
    for (const [k, list] of Object.entries(CHOICES)) {
      const v = config[k];
      if (v !== undefined && !list.includes(v)) throw new Error(`${k} must be one of: ${list.join(", ")}`);
    }
    if (config.mode_icons !== undefined && config.mode_icons !== null) {
      const mi = config.mode_icons;
      if (typeof mi !== "object" || Array.isArray(mi) || Object.values(mi).some((v) => typeof v !== "string" || !v.includes(":"))) {
        throw new Error("mode_icons must map an HVAC mode to an icon, for example heat_cool: mdi:autorenew");
      }
    }
    const extras = [];
    if (config.control_entities !== undefined && config.control_entities !== null) {
      if (!Array.isArray(config.control_entities)) throw new Error("control_entities must be a list");
      for (const it of config.control_entities) {
        const o = typeof it === "string" ? { entity: it } : it;
        if (!o || typeof o.entity !== "string" || !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(o.entity)) {
          throw new Error("control_entities: each item must be an entity id or an object with an 'entity'");
        }
        if (o.style !== undefined && !["button", "toggle"].includes(o.style)) {
          throw new Error("control_entities: style must be button or toggle");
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
      temperature_step: null,
      show_state_when_off: false,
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
      update_interval: 300,
      animation_duration: 1,
      header_style: "tiles",
      target_style: "buttons",
      mode_style: "compact",
      mode_active: "tint",
      ...preset,
      ...config,
      control_entities: extras,
      mode_colors: { ...(config.mode_colors || {}) },
      _pBands: bands(config.primary_color_thresholds, INDOOR_BANDS, config.primary_color),
      _sBands: bands(config.secondary_color_thresholds, OUTDOOR_BANDS, config.secondary_color),
    };
    this._hist = {};
    this._fetched = 0;
    this._drawn = false;
    this._animated = false;
    this._pending = null;
    this._sent = null;
    this._seen = [];
    this._build();
    if (this._hass) this.hass = this._hass;
  }

  getCardSize() {
    const c = this._config;
    return (c.show_header ? 1 : 0) + (c.show_graph ? Math.max(1, Math.round(c.height / 60)) : 0) + (c.show_controls ? 1 : 0) + (this._buttons().length ? 1 : 0) || 1;
  }

  getGridOptions() {
    const c = this._config;
    const rows =
      (c.show_header ? 1 : 0) +
      (c.show_graph ? Math.max(1, Math.round(c.height / 60)) : 0) +
      (c.show_controls ? 1 : 0) +
      (this._buttons().length ? 1 : 0);
    return { columns: 12, rows: Math.max(1, rows) };
  }

  _two() {
    return !!this._config.secondary_temperature_entity;
  }

  // control_entities split by style; each item keeps its index in the list.
  _buttons() {
    return this._config.control_entities.map((it, i) => ({ it, i })).filter((x) => x.it.style !== "toggle");
  }

  _toggles() {
    return this._config.control_entities.map((it, i) => ({ it, i })).filter((x) => x.it.style === "toggle");
  }

  // --------------------------------------------------------------------- DOM
  _build() {
    const c = this._config;
    // Transparent: no chrome at all. Otherwise the card never sets background, border, radius, shadow or blur
    // itself: it only feeds its --climate-graph-card-* variables into Home Assistant's own --ha-card-* ones (see
    // :host below), so a style put on the card by something else, such as a pop-in card's panel style, still wins.
    const chrome = c.transparent ? "background:transparent;box-shadow:none;border:none;backdrop-filter:none;-webkit-backdrop-filter:none;" : "";
    const text = c.header_style === "text";
    const stacked = c.target_style === "stacked" && c.show_controls && c.show_temperature_control;
    const toggles = this._toggles();
    const buttons = this._buttons();
    const header = c.show_header
      ? `<div class="header${text ? " text" : ""}"${text ? "" : ` style="grid-template-columns:repeat(${this._two() ? 2 : 1},minmax(0,1fr))"`}>
           ${this._tile("primary", c.show_state)}${this._two() ? this._tile("secondary") : ""}</div>`
      : "";
    const togglesHtml = toggles.length
      ? `<div class="toggles">${toggles
          .map(
            ({ i }) => `<button class="tog" data-i="${i}" role="switch" aria-checked="false"><ha-icon></ha-icon>
          <span class="sw"><span class="knob"></span></span></button>`
          )
          .join("")}</div>`
      : "";
    const top = stacked || toggles.length ? `<div class="top">${header}${stacked ? '<div class="temp stacked"></div>' : ""}${togglesHtml}</div>` : header;
    const graph = c.show_graph
      ? `<div class="graph"><svg viewBox="0 0 500 ${c.height}" preserveAspectRatio="none" role="img"></svg></div>`
      : "";
    const inlineTemp = c.show_temperature_control && !stacked;
    const modesCls = `modes${c.mode_style === "labeled" ? " labeled" : ""}${c.mode_active === "solid" ? " solid" : ""}`;
    const controls = c.show_controls
      ? `<div class="controls${inlineTemp ? "" : " modes-only"}">${inlineTemp ? '<div class="temp"></div>' : ""}<div class="${modesCls}"></div></div>`
      : "";
    const extras = buttons.length
      ? `<div class="extras" style="grid-template-columns:repeat(${Math.min(buttons.length, 2)},minmax(0,1fr))">${buttons
          .map(
            ({ i }) => `<button class="ext" data-i="${i}"><span class="shape"><ha-icon></ha-icon></span>
          <span class="info"><span class="p"></span><span class="s"></span></span></button>`
          )
          .join("")}</div>`
      : "";
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;
          --cgc-text:var(--climate-graph-card-text-color,var(--primary-text-color));
          --cgc-text2:var(--climate-graph-card-secondary-text-color,var(--secondary-text-color));
          --cgc-btn-text:var(--climate-graph-card-button-text-color,var(--cgc-text));
          --cgc-btn-bg:var(--climate-graph-card-button-background,rgba(var(--rgb-primary-text-color,255,255,255),.05));
          --cgc-radius:var(--climate-graph-card-button-radius,var(--ha-border-radius-lg,12px));
          --cgc-active:var(--climate-graph-card-active-color,var(--state-active-color,var(--primary-color)));
          --cgc-sw-w:var(--climate-graph-card-switch-width,var(--ha-switch-width,48px));
          --cgc-sw-h:var(--climate-graph-card-switch-height,var(--ha-switch-size,24px));
          --cgc-sw-t:var(--climate-graph-card-switch-thumb-size,var(--ha-switch-thumb-size,18px));${c.transparent ? "" : `
          --cgc-bg:var(--climate-graph-card-background,var(--ha-card-background));--cgc-br:var(--climate-graph-card-border-radius,var(--ha-card-border-radius));
          --cgc-bw:var(--climate-graph-card-border-width,var(--ha-card-border-width));--cgc-bc:var(--climate-graph-card-border-color,var(--ha-card-border-color));
          --cgc-sh:var(--climate-graph-card-box-shadow,var(--ha-card-box-shadow));--cgc-bf:var(--climate-graph-card-backdrop-filter,var(--ha-card-backdrop-filter))`}}
        ${c.transparent ? "" : "ha-card{--ha-card-background:var(--cgc-bg);--ha-card-border-radius:var(--cgc-br);--ha-card-border-width:var(--cgc-bw);--ha-card-border-color:var(--cgc-bc);--ha-card-box-shadow:var(--cgc-sh);--ha-card-backdrop-filter:var(--cgc-bf)}"}
        ha-card{${chrome}overflow:hidden;display:flex;flex-direction:column;gap:0}
        button{font:inherit;color:inherit;border:none;margin:0;padding:0;cursor:pointer;background:none;
          -webkit-tap-highlight-color:transparent}
        button:disabled{cursor:default;opacity:.4}
        .header{display:grid;gap:8px}
        .tile{display:flex;align-items:center;gap:10.5px;padding:12px 10.5px;min-width:0}
        .header.tap,.controls.tap{cursor:pointer}
        .shape{flex:none;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;
          justify-content:center;
          --mdc-icon-size:24px;color:var(--climate-graph-card-icon-color,rgb(var(--rgb-disabled,189,189,189)))}
        .info{min-width:0;display:flex;flex-direction:column}
        .tile .p{font-size:var(--climate-graph-card-temperature-size,var(--ha-font-size-m,14px))}
        .p{font-size:var(--climate-graph-card-button-text-size,var(--ha-font-size-m,14px));font-weight:var(--ha-font-weight-medium,500);letter-spacing:.1px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
          color:var(--cgc-text)}
        .s{font-size:var(--climate-graph-card-label-size,var(--ha-font-size-s,12px));font-weight:var(--ha-font-weight-normal,400);letter-spacing:.4px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
          color:var(--cgc-text2)}
        .has-state .n:empty,.st:empty{display:none}
        .header.text{display:flex;flex-wrap:wrap;justify-content:center;column-gap:var(--ha-space-3,12px)}
        .header.text .shape{display:none}
        .header.text .tile{padding:var(--ha-space-3,12px) var(--ha-space-1,4px);gap:0}
        .header.text .info{flex-direction:row;align-items:baseline;gap:var(--ha-space-2,8px)}
        .header.text .p,.header.text .s{font-size:var(--climate-graph-card-header-text-size,var(--ha-font-size-l,16px));letter-spacing:0}
        .header.text .n{order:1}.header.text .p{order:2}.header.text .st{order:3}
        .header.text .n:not(:empty)::after{content:":"}
        .top{display:flex;flex-wrap:wrap;align-items:center;justify-content:center}
        .top>.header{flex:1 1 auto;min-width:0}
        .top>.header:not(:last-child){margin-bottom:0}
        .top>.temp{flex:0 0 auto}
        .top>.toggles{flex:0 0 auto;margin-left:auto}
        .top:not(:last-child){margin-bottom:var(--ha-space-3,12px)}
        .toggles{display:flex;flex-direction:column;gap:var(--ha-space-2,8px);padding:var(--ha-space-3,12px) var(--ha-space-4,16px) var(--ha-space-3,12px) var(--ha-space-2,8px)}
        .tog{display:flex;align-items:center;gap:var(--ha-space-3,12px);--mdc-icon-size:24px;color:var(--cgc-ico)}
        .sw{position:relative;box-sizing:border-box;flex:none;width:var(--cgc-sw-w);height:var(--cgc-sw-h);border-radius:var(--ha-border-radius-pill,9999px);
          border:var(--ha-border-width-s,1px) solid var(--climate-graph-card-switch-border-color,var(--ha-switch-border-color,var(--ha-color-border-neutral-normal,rgba(127,127,127,.5))));
          background:var(--climate-graph-card-switch-track-color,var(--ha-switch-background-color,var(--ha-color-fill-disabled-quiet-resting,rgba(127,127,127,.35))));transition:background-color .2s,border-color .2s}
        .knob{position:absolute;box-sizing:border-box;top:50%;left:calc((var(--cgc-sw-h) - var(--cgc-sw-t)) / 2 - var(--ha-border-width-s,1px));width:var(--cgc-sw-t);height:var(--cgc-sw-t);
          border-radius:50%;transform:translateY(-50%);transition:left .2s;
          border:var(--ha-border-width-s,1px) solid var(--climate-graph-card-switch-knob-border-color,var(--ha-switch-thumb-border-color,var(--ha-color-on-neutral-normal,#9e9e9e)));
          box-shadow:var(--climate-graph-card-switch-knob-shadow,var(--ha-switch-thumb-box-shadow,var(--ha-box-shadow-s,none)));
          background:var(--climate-graph-card-switch-knob-color,var(--ha-switch-thumb-background-color,var(--ha-color-on-neutral-normal,#9e9e9e)))}
        .tog.on .sw{background:var(--climate-graph-card-switch-on-track-color,var(--ha-switch-checked-background-color,var(--ha-color-fill-primary-normal-resting,var(--primary-color))));
          border-color:var(--climate-graph-card-switch-on-border-color,var(--ha-switch-checked-border-color,var(--ha-color-border-primary-loud,var(--primary-color))))}
        .tog.on .knob{left:calc(100% - var(--cgc-sw-t) - (var(--cgc-sw-h) - var(--cgc-sw-t)) / 2 + var(--ha-border-width-s,1px));
          border-color:var(--climate-graph-card-switch-on-knob-border-color,var(--ha-switch-checked-thumb-border-color,var(--ha-color-on-primary-normal,var(--text-primary-color,#fff))));
          background:var(--climate-graph-card-switch-on-knob-color,var(--ha-switch-checked-thumb-background-color,var(--ha-color-on-primary-normal,var(--text-primary-color,#fff))))}
        .graph{border-radius:${c.border_radius === undefined ? "var(--climate-graph-card-graph-border-radius,0 0 var(--ha-border-radius-3xl,25px) var(--ha-border-radius-3xl,25px))" : esc(c.border_radius)};overflow:hidden}
        .graph.tap{cursor:pointer}
        .header:not(:last-child){margin-bottom:17px}
        .graph:not(:last-child){margin-bottom:8.5px}
        svg{display:block;width:100%;height:auto;aspect-ratio:500 / ${c.height}}
        .line{fill:none;stroke-linecap:round;stroke-linejoin:round}
        .area{stroke:none}
        .controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:29px;padding:0 10px 12px}
        .controls.modes-only{grid-template-columns:minmax(0,1fr)}
        .temp,.modes{display:flex;align-items:center;gap:10px;height:var(--climate-graph-card-button-height,var(--ha-space-9,36px));min-width:0}
        .grp{flex:1;display:flex;align-items:center;justify-content:space-between;height:var(--climate-graph-card-button-height,var(--ha-space-9,36px));min-width:0;
          border-radius:var(--cgc-radius);background:var(--cgc-btn-bg);overflow:hidden}
        .grp button{flex:none;width:38px;height:var(--climate-graph-card-button-height,var(--ha-space-9,36px));display:flex;align-items:center;justify-content:center;
          --mdc-icon-size:18px;color:var(--cgc-btn-text)}
        .val{flex:1;text-align:center;font-size:var(--climate-graph-card-target-size,var(--ha-font-size-m,15px));font-weight:var(--ha-font-weight-medium,500);white-space:nowrap;color:var(--cgc-text)}
        .temp.stacked{height:auto;gap:var(--ha-space-4,16px);padding:var(--ha-space-2,8px) var(--ha-space-4,16px);justify-content:center}
        .temp.stacked .grp{flex:none;flex-direction:column;height:auto;background:none;border-radius:0;overflow:visible}
        .temp.stacked .grp button{width:auto;height:var(--ha-space-8,32px);padding:0 var(--ha-space-4,16px);--mdc-icon-size:var(--climate-graph-card-chevron-size,var(--ha-space-6,24px))}
        .temp.stacked .unit{font-size:var(--climate-graph-card-unit-size,var(--ha-font-size-l,16px))}
        .temp.stacked .val{flex:none;font-size:var(--climate-graph-card-target-size,var(--ha-font-size-3xl,28px));font-weight:var(--ha-font-weight-normal,400)}
        .modes button{flex:1;min-width:0;height:var(--climate-graph-card-mode-button-height,var(--ha-space-9,36px));border-radius:var(--cgc-radius);display:flex;align-items:center;
          justify-content:center;--mdc-icon-size:20px;color:var(--cgc-btn-text);
          background:var(--cgc-btn-bg)}
        .modes button.on{color:var(--c);background:color-mix(in srgb,var(--c) 20%,transparent)}
        .modes.solid button.on{color:var(--climate-graph-card-mode-active-text-color,var(--text-primary-color,#fff));background:var(--c)}
        .modes.labeled{height:auto}
        .modes.labeled button{height:var(--climate-graph-card-mode-button-height,var(--ha-space-12,48px));gap:var(--ha-space-2,8px);padding:0 var(--ha-space-2,8px);--mdc-icon-size:24px}
        .lbl{font-size:var(--climate-graph-card-mode-label-size,var(--ha-font-size-m,14px));line-height:1.15;text-align:left;min-width:0;overflow-wrap:break-word}
        .extras{display:grid;gap:10px;padding:0 10px 12px}
        .ext{display:flex;align-items:center;justify-content:center;gap:8px;min-width:0;min-height:var(--climate-graph-card-button-height,var(--ha-space-9,36px));padding:0 10px;
          border-radius:var(--cgc-radius);color:var(--cgc-btn-text);
          background:var(--cgc-btn-bg)}
        .ext .info{min-width:0;display:flex;flex-direction:row;align-items:baseline;gap:6px;text-align:left}
        .ext .shape{flex:none;width:24px;height:24px;border-radius:0;--mdc-icon-size:20px;color:inherit}
        .ext.on{color:var(--c);background:color-mix(in srgb,var(--c) 20%,transparent)}
        .ext:disabled,.tog:disabled{cursor:default;opacity:.4}
      </style>
      <ha-card>${top}${graph}${controls}${extras}</ha-card>`;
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
    for (const sel of [".extras", ".toggles"]) {
      const el = root.querySelector(sel);
      if (el) el.addEventListener("click", (e) => this._extraClick(e));
    }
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
    const step = this._step(a);
    const lo = Number.isFinite(num(a.min_temp)) ? num(a.min_temp) : -Infinity;
    const hi = Number.isFinite(num(a.max_temp)) ? num(a.max_temp) : Infinity;
    const which = b.dataset.which;
    const dir = b.dataset.dir === "inc" ? 1 : -1;
    const next = this._setpoints(clim);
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
      // Keep showing what was sent until the entity reports it (or 10 s pass), so the value does not jump back to the old setpoint while the device answers.
      this._sent = p;
      clearTimeout(this._sentTimer);
      this._sentTimer = setTimeout(() => {
        this._sent = null;
        this._renderControls();
      }, 10000);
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

  _step(a) {
    return num(this._config.temperature_step) || num(a.target_temp_step) || (this._unit() === "°F" ? 1 : 0.5);
  }

  // What the entity reports, overlaid with a press still waiting to be sent and with the last value sent until the
  // entity reports it.
  _setpoints(clim) {
    const own = this._targets(clim);
    if (this._sent && !this._pending) {
      const keys = Object.keys(this._sent).filter((k) => k in own);
      const same = keys.every((k) => Math.abs(own[k] - this._sent[k]) < 1e-6);
      if (same) {
        this._sent = null;
        clearTimeout(this._sentTimer);
      }
    }
    return { ...own, ...(this._sent || {}), ...(this._pending || {}) };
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
        swap: !!c.show_state_when_off && !!clim && clim.state === "off",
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
      el.querySelector(".p").textContent = r.swap ? this._stateText(clim) : r.p;
      el.querySelector(".n").textContent = r.s;
      const st = el.querySelector(".st");
      if (st) st.textContent = r.swap ? "" : this._stateText(clim);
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
    return this._config.mode_colors[mode] || modeVar(mode);
  }

  _modeLabel(m) {
    const own = this._config.mode_labels;
    if (own && typeof own[m] === "string") return own[m];
    const h = this._hass;
    if (h && typeof h.localize === "function") {
      const t = h.localize(`component.climate.entity_component._.state.${m}`);
      if (t) return t;
    }
    const raw = String(m).replace(/_/g, " ");
    return raw.charAt(0).toUpperCase() + raw.slice(1);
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
    const tgt = this._setpoints(clim);
    const stacked = !!temp && temp.classList.contains("stacked");
    const unit = this._unit();
    const unitless = (v) => (Number.isFinite(v) ? String(Math.round(v * 10) / 10) : "—");
    const shown = (v) => (!stacked ? unitless(v) : Number.isFinite(v) ? `${v.toFixed(1)}${c.show_units ? `<span class="unit">${esc(unit)}</span>` : ""}` : "—");
    let html = "";
    if (temp && (feat & (SUPPORT_TARGET | SUPPORT_RANGE) || Object.values(tgt).some(Number.isFinite))) {
      const grp = (which, color) => {
        const v = tgt[which];
        const dis = off || !Number.isFinite(v) ? "disabled" : "";
        const dec = `<button data-dir="dec" data-which="${which}" aria-label="Decrease" ${dis}><ha-icon icon="${stacked ? "mdi:chevron-down" : "mdi:minus"}"></ha-icon></button>`;
        const inc = `<button data-dir="inc" data-which="${which}" aria-label="Increase" ${dis}><ha-icon icon="${stacked ? "mdi:chevron-up" : "mdi:plus"}"></ha-icon></button>`;
        const val = `<span class="val">${shown(v)}</span>`;
        return `<div class="grp" style="--c:${color}">${stacked ? inc + val + dec : dec + val + inc}</div>`;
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
          <ha-icon icon="${esc((c.mode_icons && c.mode_icons[m]) || HVAC_ICONS[m] || "mdi:thermostat")}"></ha-icon>${
            c.mode_style === "labeled" ? `<span class="lbl">${esc(this._modeLabel(m)).replace(/\//g, "/<wbr>")}</span>` : ""
          }</button>`
      )
      .join("");
    if (modes.innerHTML !== mhtml) modes.innerHTML = mhtml;
  }

  _renderExtras() {
    const root = this.shadowRoot;
    this._config.control_entities.forEach((it, i) => {
      const b = root.querySelector(`.ext[data-i="${i}"], .tog[data-i="${i}"]`);
      if (!b) return;
      const toggle = b.classList.contains("tog");
      const st = this._hass.states[it.entity];
      const domain = it.entity.split(".")[0];
      const name = it.name !== undefined ? it.name : (st && st.attributes.friendly_name) || it.entity;
      const icon = it.icon || (st && st.attributes.icon) || DOMAIN_ICONS[domain] || "mdi:circle-outline";
      let text = "";
      if (st) text = this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state.charAt(0).toUpperCase() + st.state.slice(1);
      const on = !!st && st.state === "on";
      const dead = !st || st.state === "unavailable";
      b.classList.toggle("on", on);
      b.style.setProperty("--c", "var(--cgc-active)");
      if (toggle) {
        b.setAttribute("aria-checked", on ? "true" : "false");
        b.style.setProperty("--cgc-ico", stateIconColor(domain, st, on));
      }
      b.disabled = dead && !it.tap_action;
      const ic = b.querySelector("ha-icon");
      if (ic.getAttribute("icon") !== icon) ic.setAttribute("icon", icon);
      if (toggle) {
        b.setAttribute("aria-label", name);
        return;
      }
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
      if (clim && (c.mode_colors[clim.state] || LINE_MODES.includes(clim.state))) return this._modeColor(clim.state);
      color = c.primary_color;
      bands = c._pBands;
    } else {
      color = c.secondary_color;
      bands = c._sBands;
    }
    if (color) return color;
    if (!Number.isFinite(val)) return UNAVAILABLE;
    const themed = (band) => `var(--climate-graph-card-${def.role}-line-color, ${band})`;
    for (const b of bands) if (b.below === null || val < b.below) return themed(b.color);
    return themed(bands[bands.length - 1].color);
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
          <stop offset="0" stop-color="${color}" style="stop-color:${color}" stop-opacity="${fade ? 0.4 : 0.15}"/>
          <stop offset="1" stop-color="${color}" style="stop-color:${color}" stop-opacity="${fade ? 0 : 0.15}"/></linearGradient>`;
        shapes += `<path class="area" fill="url(#${gid})" d="${line} L${W},${H} L0,${H} Z"/>`;
      }
      shapes += `<path class="line" stroke="${color}" style="stroke:${color}" stroke-width="${c.line_width}" d="${line}"/>`;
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
      show_state_when_off: "Show the state instead of the temperature when off",
      show_temperature_control: "Show the target temperature buttons",
      temperature_step: "Step size",
      show_units: "Show units",
      hvac_modes: "Mode buttons",
      control_entities: "Extra buttons and toggles",
      style: "Preset",
      header_style: "Temperatures",
      target_style: "Target temperature",
      mode_style: "Mode buttons",
      mode_active: "Active mode",
      mode_labels: "Mode names",
      mode_icons: "Mode icons",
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
      show_state_when_off: "While the thermostat is off, the first tile shows Off where the temperature would be.",
      show_temperature_control: "Off keeps only the mode buttons.",
      temperature_step: "Size of one press of + or -. Default: the entity's own step, else 1 °F or 0.5 °C.",
      hvac_modes: "Which mode buttons to show. Leave empty for all the thermostat's modes. Use YAML to put them in a particular order.",
      control_entities: "YAML list: an entity id, or entity, name, icon, tap_action and style. Style toggle puts a switch at the right of the header instead of a button under the controls.",
      style: "Thermostat turns on the four options below. Each one can still be changed.",
      header_style: "Tiles with icons, or one line of text such as Currently: 68.0 F.",
      target_style: "Buttons on each side of the value, or a large value with chevrons above and below.",
      mode_style: "Icons only, or an icon with the mode's name.",
      mode_active: "Tint the active mode button, or fill it with the mode's color.",
      mode_icons: "YAML map of HVAC mode to an icon, for example heat_cool: mdi:autorenew. The order of the buttons is the order of Mode buttons (hvac_modes) in Features.",
      mode_labels: "YAML map of HVAC mode to the text shown with labeled mode buttons, for example heat_cool: Auto. Other modes keep Home Assistant's names.",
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
          bool("show_state_when_off"),
          bool("show_temperature_control"),
          num("temperature_step", 0.1, 10, { step: 0.1 }),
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
        group("layout", "Layout", "mdi:view-dashboard-outline", [
          { name: "style", selector: { select: { mode: "dropdown", options: [{ value: "default", label: "Default" }, { value: "thermostat", label: "Thermostat" }] } } },
          { name: "header_style", selector: { select: { mode: "dropdown", options: [{ value: "tiles", label: "Tiles" }, { value: "text", label: "Text" }] } } },
          { name: "target_style", selector: { select: { mode: "dropdown", options: [{ value: "buttons", label: "Buttons" }, { value: "stacked", label: "Stacked" }] } } },
          { name: "mode_style", selector: { select: { mode: "dropdown", options: [{ value: "compact", label: "Icons" }, { value: "labeled", label: "Icons and names" }] } } },
          { name: "mode_active", selector: { select: { mode: "dropdown", options: [{ value: "tint", label: "Tinted" }, { value: "solid", label: "Filled" }] } } },
          { name: "mode_labels", selector: { object: {} } },
          { name: "mode_icons", selector: { object: {} } },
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
