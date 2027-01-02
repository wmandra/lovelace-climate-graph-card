# Climate Graph Card

A single Home Assistant dashboard card for a thermostat. It combines three
sections that are often built from separate cards:

- **Header**: current temperature tiles, for example indoor and outdoor.
- **Graph**: a smooth temperature history graph, drawn by the card itself with
  no dependency on other graph cards.
- **Controls**: target temperature and HVAC mode buttons.

The main entity is a `climate.*` entity. The minimum configuration is just that
entity: the card then graphs the thermostat's `current_temperature` and shows
the controls. Everything else is optional.

> **Status:** early release. The card works, but its look is still being tuned
> against real dashboards, so expect small changes between versions.

## Features

- Works with any climate entity. Heat/cool range thermostats show separate low
  and high controls in `heat_cool` mode.
- Optional second temperature, such as outdoor, with its own tile and its own
  line. Both lines share one scale by default, so the gap between them is
  visible. Set `separate_axes: true` to stretch each line to the full height.
- Any temperature entity can replace the thermostat's own reading.
- Line color follows the HVAC mode, then optional single colors or temperature
  bands. All colors are configurable.
- Each section can be hidden, and each has its own tap action.
- Target temperature changes are debounced for one second before a single
  `climate.set_temperature` call.
- No external services: history comes from Home Assistant's own history API.

## Installation

### HACS (custom repository)

1. In HACS, add `https://github.com/wmandra/lovelace-climate-graph-card` as a
   custom repository with the dashboard (frontend) category.
2. Install **Climate Graph Card** and reload the browser.

### Manual

1. Copy `lovelace-climate-graph-card.js` into your `config/www/` folder.
2. Add it as a dashboard resource of type *JavaScript module*:
   `/local/lovelace-climate-graph-card.js`.

## Configuration

Minimal:

```yaml
type: custom:climate-graph-card
entity: climate.thermostat
```

Indoor and outdoor:

```yaml
type: custom:climate-graph-card
entity: climate.thermostat
primary_temperature_entity: sensor.indoor_temperature
secondary_temperature_entity: sensor.outdoor_temperature
secondary_temperature_icon_entity: sensor.outdoor_condition
graph_tap_action:
  action: navigate
  navigation_path: energy
```

### Entities and labels

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | The `climate.*` entity. |
| `primary_temperature_entity` | thermostat `current_temperature` | Replaces the thermostat's reading for the first tile and line. |
| `secondary_temperature_entity` | none | Adds a second tile and line. |
| `primary_name` | `Indoor` | Label under the first temperature. |
| `secondary_name` | `Outdoor` | Label under the second temperature. |
| `primary_temperature_icon` | follows HVAC mode | Static `mdi:` icon for the first tile. |
| `secondary_temperature_icon` | `mdi:thermometer` | Static `mdi:` icon for the second tile. |
| `primary_temperature_icon_entity` | none | Use this entity's `icon` attribute for the first tile. |
| `secondary_temperature_icon_entity` | none | Use this entity's `icon` attribute for the second tile. |

### Sections

| Option | Default | Description |
| --- | --- | --- |
| `show_header` | `true` | Show the temperature tiles. |
| `show_graph` | `true` | Show the history graph. |
| `show_controls` | `true` | Show target temperature and HVAC mode controls. |
| `show_state` | `false` | Show the climate entity's state (Heat, Off, ...) in the first tile, in the same style as the label. It goes under the label, or directly under the temperature when the label is empty (`primary_name: ''`). |
| `show_state_when_off` | `false` | While the thermostat is off, the first tile shows its state (Off) in place of the temperature, for example `Shower: Off` in the text header. The temperature comes back when it is on. With `show_state` also on, the state is not shown twice. |
| `show_units` | `true` | Show the unit after the temperatures in the header (`71.2 °F`). `false` shows `71.2`. |
| `temperature_size` | `14` | Font size of the temperatures in the header: a number of pixels or a CSS length such as `1.5rem` or `calc(1rem + 2px)`. The labels, the state and the target temperature keep their size. A theme can set `--climate-graph-card-temperature-size` instead (see [THEME_VARIABLES.md](THEME_VARIABLES.md)); the option wins. |
| `show_temperature_control` | `true` | Show the target temperature buttons. Set to `false` to keep only the HVAC mode buttons, which then use the full width. |
| `temperature_step` | the entity's `target_temp_step`, else `1` (°F) or `0.5` (°C) | Size of one press of the target buttons. The value always snaps to a multiple of it. The number shown is the setpoint; after a press it stays on the value you sent until the entity reports it. |
| `hvac_modes` | the entity's modes | List and order of mode buttons, for example `[heat_cool, heat, cool, "off"]`. |
| `control_entities` | none | Extra buttons in a row under the controls, for example a shower's head switches. Each item is an entity id or `{entity, name, icon, tap_action}`. Buttons use the same pill style as the HVAC mode buttons: the icon, the name (the friendly name unless overridden) and the state on one line, centered in the button, two to a row. A button is tinted like the active mode while the entity is `on`. Tapping toggles switches, lights, fans, humidifiers, sirens and input booleans; any other entity opens more-info; a `tap_action` replaces either. Unavailable entities are dimmed and disabled. The row works with the other sections hidden. The visual editor shows it as a YAML field, because an item can be a bare entity id or an object. |
| `header_tap_action` | `more-info` | Action for the whole header. |
| `graph_tap_action` | `none` | Action for the whole graph. |
| `control_tap_action` | `none` | Action for the empty space in the controls section. The buttons keep their own behavior. |

Tap actions use the standard Home Assistant action format (`more-info`,
`navigate`, `perform-action`, `url`, `toggle`, `none`).

### Graph

| Option | Default | Description |
| --- | --- | --- |
| `hours_to_show` | `24` | History window. |
| `points_per_hour` | `0.5` | Averaging resolution. |
| `line_width` | `3` | Line width in viewBox units. It scales with the card width, like `height`. |
| `height` | `95` | Graph height in viewBox units. The graph keeps a 500:`height` shape and scales with the card width, so 95 is about 78 px on a 413 px wide card. |
| `separate_axes` | `false` | Scale each line to the full graph height instead of sharing one scale. |
| `fill` | `fade` | `fade`, `true` or `false`. |
| `smoothing` | `true` | Smooth the lines. |
| `animate` | `true` | Draw-in animation on first render. |
| `animation_duration` | `1` | Seconds per line. The primary line draws first, then the secondary. |
| `border_radius` | `0 0 24px 24px` | CSS `border-radius` of the graph area. The default keeps the top square so the graph joins the header, and rounds the bottom. |
| `update_interval` | `300` | Seconds between history refreshes. |
| `transparent` | `true` | No card background, shadow, border or backdrop blur. |

### Layout

All of these default to the original look. `style: thermostat` turns on the four options under it for a one-line text header, a large target value with chevrons, and mode buttons with names. Each option can still be set on its own and wins over the preset.

| Option | Default | Description |
| --- | --- | --- |
| `style` | `default` | `thermostat` is a preset for `header_style: text`, `target_style: stacked`, `mode_style: labeled` and `mode_active: solid`. |
| `header_style` | `tiles` | `tiles` shows an icon with each temperature. `text` shows one centered line such as `Currently: 68.0 °F  Outdoor: 34.0 °F`, using the two labels. |
| `target_style` | `buttons` | `buttons` puts − and + on each side of the value. `stacked` shows a large value with a chevron above and below it. With `stacked` the target sits beside the header when there is room and wraps below it when there is not. |
| `mode_style` | `compact` | `compact` shows icons only. `labeled` adds the mode's name and makes the buttons taller. |
| `mode_active` | `tint` | `tint` colors the active mode button's icon and tints its background. `solid` fills it with the mode's color. |
| `mode_labels` | HA's names | Text for the mode buttons when `mode_style: labeled`, as a map of mode to text, for example `heat_cool: Auto`. Modes you do not list keep Home Assistant's names. |
| `mode_icons` | `mdi:fire`, `mdi:snowflake`, and so on | Icon per mode, for example `heat_cool: mdi:autorenew`. Modes you do not list keep the defaults. |

```yaml
type: custom:climate-graph-card
entity: climate.great_room
style: thermostat
primary_name: Currently
secondary_temperature_entity: sensor.outdoor_temperature
show_graph: false
```

### Toggles

An item in `control_entities` can set `style: toggle`. It then shows its icon and a switch at the right of the header, stacked one above the other, instead of a button under the controls. Items without a style are buttons as before, and the two can be mixed.

```yaml
type: custom:climate-graph-card
entity: climate.master_bathroom_moen_shower
style: thermostat
header_style: tiles
show_graph: false
show_state: true
show_temperature_control: false
hvac_modes: [heat, "off"]
control_entities:
  - entity: switch.master_bathroom_moen_shower_main_head
    icon: mdi:shower-head
    style: toggle
  - entity: switch.master_bathroom_moen_shower_rain_head
    icon: mdi:shower
    style: toggle
```

### Colors

| Option | Default | Description |
| --- | --- | --- |
| `mode_colors` | Home Assistant's climate state colors | HVAC mode to color. Used for the first line and the active mode button. Without it, the card uses its theme variable for the mode (`THEME_VARIABLES.md`), then Home Assistant's `--state-climate-*-color`. |
| `primary_color` | none | Single color for the first line. |
| `primary_color_thresholds` | built-in bands | Temperature bands: the first entry whose `below` is greater than the value wins, and an entry without `below` covers the rest. |
| `secondary_color` | none | Single color for the second line. |
| `secondary_color_thresholds` | built-in bands | Same, for the second line. |

The first line's color is chosen in this order: the mode color, then
`primary_color`, then the bands. The second line uses `secondary_color`, then
its bands. The built-in bands assume Fahrenheit, so set your own thresholds if
you use Celsius.

```yaml
primary_color_thresholds:
  - { below: 55, color: "#B4A5B7" }
  - { below: 70, color: "#D2E5DE" }
  - { color: "#E37575" }
```

## Theming

Every color and font size has a card variable that falls back to a Home Assistant value. See [THEME_VARIABLES.md](THEME_VARIABLES.md).

## Visual editor

The editor has the thermostat, the two temperature sensors and their labels at the top, then collapsible groups: Content (icons), Features (what to show, `hvac_modes`, `control_entities`), Layout (the preset and the four layout options), Graph, Appearance, Colors and Interactions. Every option can be edited there. `control_entities`, `mode_colors` and the two threshold lists are YAML fields inside the editor. `hvac_modes` is a multi-select of the standard modes; use YAML for a particular order. The card has a live preview in the card picker, using your first thermostat.

## License

[MIT](LICENSE)

---

Developed with the assistance of Claude.ai.

### Extra control buttons

```yaml
type: custom:climate-graph-card
entity: climate.master_bathroom_moen_shower
show_graph: false
show_temperature_control: false
control_entities:
  - switch.master_bathroom_moen_shower_main_head
  - entity: switch.master_bathroom_moen_shower_rain_head
    name: Rain head
    icon: mdi:shower
```
