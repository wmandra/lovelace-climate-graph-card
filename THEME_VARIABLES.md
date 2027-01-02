# Climate graph card: theme variables

Set these in a theme (under the theme's name in `themes.yaml`) or with card-mod. Theme values are strings, so write sizes and colors in quotes and leave off the `--`. Each variable falls back to the Home Assistant value shown, so you only set what you want to change. An option on the card wins over a theme variable where one is noted.

## Text

| Variable | Default | What it does |
| --- | --- | --- |
| `--climate-graph-card-text-color` | `--primary-text-color` | Temperatures, target value and button text. |
| `--climate-graph-card-secondary-text-color` | `--secondary-text-color` | Labels and the state under the temperatures. |
| `--climate-graph-card-temperature-size` | `--ha-font-size-m` | Font size of the temperatures in the tile header. The `temperature_size` option wins. |
| `--climate-graph-card-label-size` | `--ha-font-size-s` | Font size of the labels and the state in the tile header, and of the state on extra buttons. |
| `--climate-graph-card-header-text-size` | `--ha-font-size-l` | Font size of the text header (`header_style: text`). |
| `--climate-graph-card-target-size` | `--ha-font-size-m` (`--ha-font-size-3xl` when stacked) | Font size of the target temperature. |
| `--climate-graph-card-unit-size` | `--ha-font-size-l` | Font size of the unit (°F) next to the stacked target value. |
| `--climate-graph-card-chevron-size` | `--ha-space-6` | Size of the chevrons on the stacked target. |
| `--climate-graph-card-mode-label-size` | `--ha-font-size-m` | Font size of the mode names (`mode_style: labeled`). |
| `--climate-graph-card-button-text-size` | `--ha-font-size-m` | Font size of the names on extra buttons. |

## Buttons

| Variable | Default | What it does |
| --- | --- | --- |
| `--climate-graph-card-button-background` | 5% of the text color | Background of the mode, target and extra buttons. |
| `--climate-graph-card-button-text-color` | `--climate-graph-card-text-color` | Icon and text color of those buttons. |
| `--climate-graph-card-button-radius` | `--ha-border-radius-lg` | Corner radius of those buttons. |
| `--climate-graph-card-button-height` | `--ha-space-9` | Height of the target and extra buttons and of compact mode buttons. |
| `--climate-graph-card-mode-button-height` | `--ha-space-9` (`--ha-space-12` when labeled) | Height of the mode buttons. |
| `--climate-graph-card-mode-active-text-color` | `--text-primary-color` | Text and icon color of the active mode when `mode_active: solid`. |
| `--climate-graph-card-active-color` | `--state-active-color`, then `--primary-color` | Color of an extra button or toggle that is on. |
| `--climate-graph-card-icon-color` | `--rgb-disabled` | Color of the icons in the tile header. |

## Mode colors

Used for the line, the active mode button and the target value. The `mode_colors` option wins.

| Variable | Default | What it does |
| --- | --- | --- |
| `--climate-graph-card-mode-heat-color` | `--state-climate-heat-color` | Heat. |
| `--climate-graph-card-mode-cool-color` | `--state-climate-cool-color` | Cool. |
| `--climate-graph-card-mode-fan-only-color` | `--state-climate-fan_only-color` | Fan only. |
| `--climate-graph-card-mode-heat-cool-color` | `--state-climate-heat_cool-color`, then `--primary-color` | Heat/Cool. |
| `--climate-graph-card-mode-auto-color` | `--state-climate-auto-color` | Auto. |
| `--climate-graph-card-mode-dry-color` | `--state-climate-dry-color` | Dry. |
| `--climate-graph-card-mode-off-color` | `--state-climate-off-color`, then `--disabled-text-color` | Off. |

## Graph

| Variable | Default | What it does |
| --- | --- | --- |
| `--climate-graph-card-primary-line-color` | the temperature bands | Color of the first line when the mode does not set it. The `primary_color` option wins. |
| `--climate-graph-card-secondary-line-color` | the temperature bands | Color of the second line. The `secondary_color` option wins. |
| `--climate-graph-card-unavailable-color` | `--disabled-text-color` | Color of a line with no reading. |
| `--climate-graph-card-graph-border-radius` | `0 0 var(--ha-border-radius-3xl) var(--ha-border-radius-3xl)` | Corner radius of the graph area. The `border_radius` option wins. |

## Toggles

For `control_entities` items with `style: toggle`.

| Variable | Default | What it does |
| --- | --- | --- |
| `--climate-graph-card-toggle-icon-color` | HA's state color lookup, off | Icon color while the entity is off. Falls back to `--state-{domain}-{device_class}-{state}-color`, `--state-{domain}-{state}-color`, `--state-{domain}-inactive-color`, then `--state-inactive-color`. |
| `--climate-graph-card-toggle-icon-on-color` | HA's state color lookup, on | Icon color while the entity is on. Falls back to `--state-{domain}-{device_class}-on-color`, `--state-{domain}-on-color`, `--state-{domain}-active-color`, then `--state-active-color`. |
| `--climate-graph-card-switch-width` | `--ha-switch-width` | Switch width. |
| `--climate-graph-card-switch-height` | `--ha-switch-size` | Switch height. |
| `--climate-graph-card-switch-thumb-size` | `--ha-switch-thumb-size` | Knob size. |
| `--climate-graph-card-switch-track-color` | `--ha-switch-background-color` | Track when off. |
| `--climate-graph-card-switch-border-color` | `--ha-switch-border-color` | Track border when off. |
| `--climate-graph-card-switch-knob-color` | `--ha-switch-thumb-background-color` | Knob when off. |
| `--climate-graph-card-switch-knob-border-color` | `--ha-switch-thumb-border-color` | Knob border when off. |
| `--climate-graph-card-switch-knob-shadow` | `--ha-switch-thumb-box-shadow` | Knob shadow. |
| `--climate-graph-card-switch-on-track-color` | `--ha-switch-checked-background-color` | Track when on. |
| `--climate-graph-card-switch-on-border-color` | `--ha-switch-checked-border-color` | Track border when on. |
| `--climate-graph-card-switch-on-knob-color` | `--ha-switch-checked-thumb-background-color` | Knob when on. |
| `--climate-graph-card-switch-on-knob-border-color` | `--ha-switch-checked-thumb-border-color` | Knob border when on. |

## Card

These apply only when `transparent: false`. With `transparent: true` (the default) the card has no background, border, shadow or blur. The card does not paint these itself: it passes them to Home Assistant's own `ha-card` variables, so a style put on the card from outside, such as a panel style, still wins over them.

| Variable | Default | What it does |
| --- | --- | --- |
| `--climate-graph-card-background` | `--ha-card-background` | Card background. |
| `--climate-graph-card-border-radius` | `--ha-card-border-radius` | Card corner radius. |
| `--climate-graph-card-border-width` | `--ha-card-border-width` | Border width. |
| `--climate-graph-card-border-color` | `--ha-card-border-color` | Border color. |
| `--climate-graph-card-box-shadow` | `--ha-card-box-shadow` | Card shadow. |
| `--climate-graph-card-backdrop-filter` | `--ha-card-backdrop-filter` | Blur behind the card. |

[Back to the README](README.md)
