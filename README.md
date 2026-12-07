# 📤 Data Exporter

![Data Exporter — export entities and history](banner.png)

Browse, filter and export reviewed Home Assistant entity data to CSV / JSON /
YAML, with optional browser-local snapshots for state comparisons. Zero configuration: add the card and it lists the entities supplied to your Home Assistant session.

[![Version](https://img.shields.io/github/v/release/MacSiem/ha-data-exporter)](https://github.com/MacSiem/ha-data-exporter/releases) [![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> Part of the [HA Tools](https://github.com/MacSiem) ecosystem — split into individual HACS-installable plugins.

## How it works

**Short version: it works automatically.** The card needs no configuration and
no extra integration:

1. **Entities from HA state.** On load, the card lists every entity from
   `hass.states` — domain filter, live text search, and sortable columns
   (Entity ID / Name / State / Domain / Attribute count).
2. **Attribute drill-down + 24h history.** Expanding a row shows its full
   attribute set and, on demand, its last 24h of state changes fetched from
   your own Home Assistant instance over the dashboard's existing connection
   (`history/history_during_period`), so it keeps working without a reload.
3. **Export on your terms.** Choose selected entities or the current filtered
   scope, choose columns and their order, and review the exact JSON, CSV or YAML.
   Edit the filename before explicitly saving. **Area** and **Device** are
   ordinary columns: tick `area_name`, `area_id`, `device_name` or `device_id`
   in **Columns and format**. Entity IDs and names stay private: opt in for
   each export only when you need them. An entity's own area takes precedence
   over its device's area.
4. **Optional local snapshots.** Capture states manually or at a chosen
   interval, then compare two saved snapshots. Changes and timestamps belong
   to this browser; they are not a reconstruction of Recorder history.

### Export and saved comparisons

The **Export** tab follows three steps: choose entities, open **Columns and
format** when needed, then use the single **Preview and save** action at the
bottom. On narrow cards such as phones, this action bar and its selection counts
stay pinned to the bottom of the screen while you scroll the list. Its scope selector chooses selected entities (including those hidden by
filters) or all entities within the current filters, across every page. Counts
show both scopes before you open the review dialog.

**+ Filter** opens area/device filters and loads the three Home Assistant
registries on first use. An unavailable registry disables these filters and
shows **Try again**; reopening the panel does not automatically retry. Remove an
active filter with its × button without losing selected entities.

**Records and comparison** contains manual/periodic snapshots, retention and
before/after comparison. Switching tabs preserves your choices and the running
snapshot interval. It does not take an extra snapshot.

Snapshot choices, comparison timestamps and expanded history show readable dates
with seconds and a time zone offset. The default time zone comes from your
system/browser. Your Home Assistant profile can explicitly choose server time,
12/24-hour time and system date formatting. Repeated hours during daylight-saving
changes remain distinguishable. Raw timestamps and export values keep their
original representation.

Each preview freezes the exact file contents and shows when it was created.
Live sensor updates do not erase it or disable Save: a notice tells you when
Home Assistant has newer values. **Save** keeps the reviewed bytes;
**Refresh preview** builds a new file from the current values. Changes to the
export choices, entity membership, source availability or Home Assistant
access still require a fresh review. A saved comparison remains independent
of later live state changes; access changes still cancel its review.

**Select all within filters (N)** selects every entity matching the current
filters, on every page; **Clear selection (N)** also clears entities hidden by
filters. Both buttons sit above the table in every layout. `show_select_all:
false` hides the select-all button and the header checkbox.

On narrow cards, **Sort by** replaces the table header. Help starts collapsed,
and dismissing it is remembered for the current Home Assistant user in this
browser. The visual editor can select the initial tab, available tabs and help.

### Saving in the Home Assistant app

In the Home Assistant app on iPhone, iPad or Mac, **Save** can fail with the
error `NSURLErrorDomain -999` instead of downloading the file; a web browser
saves normally. Inside the app the review dialog says so and offers two
alternatives that use exactly the reviewed preview:

- **Copy to clipboard** copies the file content. Paste it into Notes, Files,
  a text editor or a spreadsheet and save it there.
- **Show as text** shows the content as selected text when the app does not
  allow copying. Use the system Copy command.

Neither creates a file or repeats the review. To get a file directly, open your
Home Assistant address in Safari or another browser and use **Save** there.

### Add to your dashboard

Administrators can choose **Add to my dashboard**, an existing dashboard, view,
section and width. Review the actual card before choosing **Add**. The window
keeps a local copy of the original configuration and offers **Undo** until it is
closed. Another edit prevents Undo from overwriting that newer configuration.
Home Assistant has no atomic compare-and-save API: a concurrent edit between the
last check and save remains a limitation. An uncertain save is checked by reading
the result, without automatically repeating the write.

YAML dashboards offer copy-only card configuration; automatic dashboards and
unsupported layouts remain unchanged. The standard Home Assistant editor stays
available. Card previews do not run periodic snapshots.

### Card sizes

![Data Exporter as buttons, tiles and a compact card on a phone (dark theme)](docs/screenshots/card-sizes-4.5-dark-390.png)

![Data Exporter sizes on a wide screen (light theme)](docs/screenshots/card-sizes-4.5-light-1280.png)

*Captured with version 4.5.0 in a separate test Home Assistant with synthetic
helpers. Buttons and tiles take one row; on a phone they show the name and the
number of entities. [Capture details](docs/screenshots/card-sizes-4.5-provenance.json).*

Like the other HA Tools cards, Data Exporter can sit on a dashboard as a small
card. Set **Card size** in the visual editor, or `variant` in YAML:

- `button` and `tile`: one row with the icon, the name and the number of entities
  the card exports; on wider cards also the domains.
- `compact`: the name and number on one line, the domains below.
- No `variant` (or `full`): the full Data Exporter, exactly as before.

Tap a small card to open the full Data Exporter in a window (a full-screen sheet
on phones) with the same settings: domains, format, page size and snapshot
storage. Press Esc or Back to close it. Household members see the same card;
it lists the entities supplied to their Home Assistant session.

```yaml
type: custom:ha-data-exporter
variant: button             # button | tile | compact | full
name: Export                # optional label on the small card and the window title
domains: [sensor, light]
appearance: pill            # card | flat | pill
tap_target: full            # full | more-info (with tap_entity) | navigate (with navigation_path)
hold_action: none           # button only: none | full | more-info | navigate
```

Small cards do not take automatic snapshots; open the full card (or keep a full
card on another view) for that.

### What is automatic vs. manual

| Automatic | Manual (optional) |
|---|---|
| Listing every entity, with domain counts | Filtering by domain / search text |
| Sortable table columns | Choosing selected rows or all within filters |
| Live entity count + pagination (15/25/50/100 per page) | Choosing export format: CSV / JSON / YAML |
| Theme follows your Home Assistant theme (light/dark) | Including attributes in the export |
| Confirming before an export leaves your device | Enabling periodic local snapshots + interval/retention |

## Screenshots

![Data Exporter: choose entities, columns and reviewed scope](docs/screenshots/export-panel-4.3-native.png)

*Captured with version 4.3.0 in real Home Assistant, with synthetic QA sensors; the
layout is the same in 4.5. The full panel keeps one Preview and save action after
selection and column settings.*

![Data Exporter on a narrow screen](docs/screenshots/export-mobile-4.3-native.png)

*At 390 px, Sort by replaces the table header and entity identifiers remain
readable. Help starts collapsed. Language and colors follow the HA profile.*

![Review the exact export before saving](docs/screenshots/export-review-4.3-native.png)

*The review explains included/excluded fields and unavailable metadata. Private
fields start off. These captures do not demonstrate a downloaded file.
[Capture details](docs/screenshots/native-v53-provenance.json).*

### Snapshot comparison

![Browser-local snapshot comparison](docs/screenshots/snapshot-comparison.png)

*Compare only changed states with both saved timestamps. Missing entities are explicit;
`0`, `unavailable` and `unknown` keep their distinct meanings. The export contains the
complete comparison, including changes beyond the visible page.*

## Installation

**Data Exporter is in the HACS default store** (category: **Plugin** / Lovelace dashboard resource) — no custom repository needed:

1. Open **HACS** in Home Assistant
2. Search for **Data Exporter**
3. Install and refresh your browser

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=MacSiem&repository=ha-data-exporter&category=plugin)

## Quick start

Edit a dashboard, choose **Add card**, search for **Data Exporter**, and save.
No fields are required. Use the visual editor for the title, default tab, visible
tabs and help. YAML remains optional:

```yaml
type: custom:ha-data-exporter
```

That's it — no options are required. Optional config:

```yaml
type: custom:ha-data-exporter
title: Data Exporter       # default: the tool name in your language
variant: full              # button | tile | compact | full (see Card sizes)
default_format: csv        # csv | json | yaml
default_tab: export        # export | records; must be included in tabs
page_size: 15              # rows per page, 1–1000 (default 15)
tabs: [export, records]    # at least one; controls presentation, not permissions
show_help: true
show_support: true         # optional link, administrators only
show_select_all: true      # Select all within filters above the table
domains:                    # restrict the browser to specific domains
  - sensor
  - light
  - switch
storage_key: living_room    # separate snapshot storage per card instance
```

### Optional sidebar panel (`configuration.yaml`)

```yaml
panel_custom:
  - name: ha-data-exporter
    sidebar_title: Data Exporter
    sidebar_icon: mdi:home-assistant
    url_path: ha-data-exporter
    js_url: /local/community/ha-data-exporter/ha-data-exporter.js
    embed_iframe: false
    config: {}
```

After restart, **Data Exporter** appears in the HA sidebar.

The visual editor supports the card size and its look, title, domains, default
format, page size, attribute visibility, **Select all within filters**,
`storage_key`, initial/available tabs, help and support visibility. Other YAML
options remain preserved. Page size must be an integer from 1 to 1000. Domains
are a list of the domains in your Home Assistant: tick the ones to export, or
none for all.

The **Settings** button opens the suite settings when embedded in HA Tools Panel.
In a standalone card it shows configuration guidance; administrators edit the card
in the dashboard, while other users can change the export and snapshot controls.

## Features

- Browse every entity in your instance with a live domain filter and text search.
- Sortable table — Entity ID, Name, State, Domain, Attribute count; keyboard
  sort controls and named selection checkboxes. Narrow containers show records
  with ID, name and state together.
- Expandable per-entity attribute view, plus on-demand 24h state history from
  Home Assistant's own history API.
- Export selected entities, or everything currently filtered, to **CSV, JSON
  or YAML** — with reviewed attributes and opt-in device/area metadata. Choose
  columns and their order, and filter by loaded area/device metadata.
  Selected entities remain selected when search or domain filters hide them; exports
  still respect the card’s configured `domains` and omit entities that no longer exist.
- CSV protects spreadsheet cells containing formula-like text; numeric values
  stay numeric.
- Native review dialog before every export, with editable filename, format,
  Included/Excluded lists and exact file preview. A download handoff remains
  unconfirmed when the browser cannot confirm the filesystem result. The file
  link stays valid for one minute. In the Home Assistant app, where Save can
  fail with `NSURLErrorDomain -999`, **Copy to clipboard** and **Show as text**
  provide the same reviewed content without a download.
- Optional periodic snapshots (30s–1h interval, 20–200 kept) for a
  browser-local state comparisons, independent of HA's recorder. Select two
  snapshots and export changed states with their observed timestamps.
- Bundled Bento Design System (light + dark mode, follows your HA theme, mobile-friendly).
- Self-contained — no shared HA Tools dependency.
- Tool settings, snapshots and dismissed-banner state are cached in browser `localStorage`.

## FAQ

**Do I have to configure anything?**
No. Add the card and it lists every entity in your Home Assistant instance by itself.

**Does this send my data anywhere?**
No third-party or cloud calls. Area/device filters load registries from your
own Home Assistant only when requested. Ticking an area/device column or
exporting reviewed private metadata can read those registries; unavailable or
refused metadata stays explicit.
Expanding an entity row loads its 24h history from your own Home Assistant over
the dashboard's WebSocket connection (`history/history_during_period`); the card
reads no access token. Files are prepared in your browser and are never
uploaded. The review dialog starts with names and IDs excluded. Tokens, users,
addresses, raw configuration and arbitrary text states/attributes stay excluded
in every mode, including private opt-in. Numeric values, reviewed enums, units
and timestamps follow the export policy; missing or excluded cells are null.

**Where are snapshots stored?**
In your browser's `localStorage`, per browser and per device. Clearing browser
data removes them. Exports can contain current filtered/selected entity data
or state changes between two explicitly chosen local snapshots. The latter
includes observed states and timestamps, without interpolation or a claim of
complete server history.
The same Home Assistant origin and browser profile share this storage across
accounts. Clear snapshots before handing that profile to another person;
`storage_key` separates cards, not user accounts.

**Can I keep separate snapshot histories per card instance?**
Yes — set `storage_key: <name>` in the card YAML. Snapshots *and* snapshot
settings (interval, retention, enabled state) are stored in `localStorage`
under that name, so each card with its own `storage_key` gets an independent
snapshot namespace. Cards without a `storage_key` all share the `default`
namespace.

**Which export formats are supported?**
CSV, JSON and YAML, selectable in the review dialog. Reviewed attributes are
optional. JSON and YAML contain a report wrapper and `rows`; CSV includes report
metadata alongside row columns. Column choices and their order are preserved.
Unknown attribute or column names cannot introduce raw fields into the file;
unreviewed columns use `excluded-column-N` and null values. CSV formula-like
text remains inert while numeric values retain their sign and zero.

**Can I limit the browser to specific domains?**
Yes — set `domains: [sensor, light, ...]` in the card YAML (see Quick start).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## Support

If this tool makes your Home Assistant life easier, consider supporting the project:

- [☕ Buy Me a Coffee](https://buymeacoffee.com/macsiem)
- [💳 PayPal](https://www.paypal.com/donate/?hosted_button_id=Y967H4PLRBN8W)

The optional in-card support link is shown only to administrators. Dismiss it in the card or set `show_support: false` in the card configuration.

## License

MIT — see [LICENSE](LICENSE).

## Privacy and data

Exports contain only reviewed fields. Entity names and IDs require explicit
consent for each export. Area and device columns appear only when you tick them
(or turn on private fields); unsafe labels such as addresses or URLs stay empty.
Credentials, users, addresses and raw configuration remain excluded. Review the exact file preview before saving.
Keep exports private and use synthetic records when reporting a bug.

This browser plugin has no server-side feature policy, services or entities of
its own. It uses the current user's Home Assistant session for states, history
and registries; it never substitutes an administrator account. Card options and
hidden tabs are presentation settings, not access restrictions on data already
available to that session. Dashboard writes require administrator authorization
in Home Assistant itself. There is no per-user server policy to configure here,
and no background export service.

Dashboard visibility is not a data-access boundary: Home Assistant can still
allow an authenticated user to read a hidden dashboard's configuration. Keep
secrets out of card options. A browser-only setting cannot revoke data already
delivered to that browser; access to source data must be restricted in Home
Assistant itself.

See [SECURITY.md](SECURITY.md) for safe vulnerability reporting and [NOTICE](NOTICE) for licensing notices.

The entity table, filters, export toolbar, pagination, first-run guidance and optional support labels follow the Home Assistant language (Polish or English, including Polish regional locales). Ordinary language updates preserve the focused search and text selection, selected entities, format, attribute choice and dismissed guidance/support.

Snapshot exports retain the privacy decision made when each new snapshot was
captured. Renaming or deleting an entity does not expose a state that was
identified as a credential by its original name. Older snapshots do not contain
that classification: their numeric states are omitted from reviewed exports,
while known enum/unavailable states remain. Existing local history is not
rewritten or deleted, and new ordinary numeric measurements retain zero values.

Snapshot comparison shows changed states and both saved timestamps directly in the card, with 20 changes per page. Missing entities are explicit and attributes are not compared; the reviewed export includes the complete comparison.
