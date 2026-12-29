# Changelog

## 3.5.1-beta.1

- Show **6 GHz** instead of the raw `band6` value for clients and Decos. Thanks to [@ColinSainsbury](https://github.com/ColinSainsbury) for the band label fix in [PR #38](https://github.com/dkwolf1/ha-tplink-card/pull/38).
- Count connected **6 GHz** clients separately under **Client activity**.
- Show all reported Deco backhaul bands, including **5 GHz · 6 GHz**, in the mesh diagram and Deco diagnostics. The diagram needs a reported upstream Deco to draw a line. See [issue #34](https://github.com/dkwolf1/ha-tplink-card/issues/34).

## 3.5.0

- Show a per-Deco LED indicator in the mesh diagram. The detail panel shows the configured mode, off times and settings inherited from the main Deco. Scheduled indicators use the Home Assistant time zone and support overnight schedules.
- Add confirmed LED changes for Home Assistant administrators when the integration exposes the relevant action and reports that the selected Deco can be controlled. Changes to the main Deco also apply to nodes that follow it.
- Support English, Dutch, German and French. The LED feature uses the sensors and actions prepared for ha-deco v4.9.0 and adapts to the capabilities reported by the integration.

## 3.4.0

- Show **Ethernet backhaul** for wired satellites whose upstream Deco is unknown. The mesh diagram draws links from the reported topology.
- Show a count of wired, wireless and unknown satellite connections under **Technical diagnostics**. Thanks to [@dinan5](https://github.com/dinan5) for reporting the backhaul display in [#29](https://github.com/dkwolf1/ha-tplink-card/issues/29).
- Show **Reserved IP** separately from **Current IP** when the integration reports a reservation. The main Deco can optionally show the reported reservation count.
- Add opt-in admin controls to reserve an IP with [ha-deco v4.7.0](https://github.com/dkwolf1/ha-deco/releases/tag/v4.7.0) and remove a reservation with the removal action available in [ha-deco v4.8.0](https://github.com/dkwolf1/ha-deco/releases/tag/v4.8.0). Both require write support for DHCP reservations in the integration.

## 3.3.0

- Add an optional **Mesh health check** under **Technical diagnostics**. Enable it in the editor or with `mesh_health_check: true`. The card detects the action and last-check sensor for the selected mesh.
- Show the last connection reported by Deco, ping replies, and average round-trip latency from Home Assistant. Distinguish an unanswered ping from a missing address or an unavailable probe.
- Keep the last report visible while a new check runs or after a failed attempt. Fit the report alongside other diagnostics on wide dashboards and stack it below them on mobile.
- Add English, Dutch, German, and French labels and update the documentation.

## 3.2.0

- Give the mesh more room in wide layouts, with Wi-Fi and client activity beside it and a full-width traffic chart below. On mobile, Deco details appear directly beneath the diagram. CPU, memory, backhaul speed and API timing are grouped under **Technical diagnostics**.
- Show how many Decos are online and how recent reported data is. Warn when a known update is at least five minutes old or the connection to Home Assistant is lost.
- Add **Find clients** to search the selected mesh by name, MAC or IP address and filter by Deco or connection type. Open the linked Deco from a result or use enabled client controls with the existing administrator checks.
- Add English, Dutch, German and French text for the client directory and data freshness and refresh the desktop and mobile examples.
- Update the indirect development dependencies `cross-spawn` and `minimatch` to patched versions.

## 3.1.0

- Restart an individual Deco from its details or the whole mesh from **Manage**. Home Assistant administrators need enabled restart buttons from a compatible ha-deco build. The published ha-deco v4.2.0 release does not include them.
- Match restart buttons to the Home Assistant device and integration entry. Confirm the restart manually if the integration asks for a second press within 30 seconds.
- Refresh the mesh when Deco trackers or restart buttons change in Home Assistant. Keep restart results visible if the button goes offline during a request.
- Provide restart controls and feedback in English, Dutch, German and French.

## 3.0.3

- Use the installed TP-Link Deco integration icon in the card header through Home Assistant's [Brands API](https://contributors.home-assistant.io/blog/2026/02/24/brands-proxy-api/).
- Fall back to the built-in network icon when the Brands API or the integration icon is unavailable.

## 3.0.2

- Align the guest and 2.4 GHz IoT Wi-Fi labels with stable [ha-deco v4.2.0](https://github.com/dkwolf1/ha-deco/releases/tag/v4.2.0). Existing entity IDs still work.
- Hide unavailable Wi-Fi controls and omit the monitor button when there is no advice, channel data, or scan action to show.
- Clarify when Deco updates its advice without an observed completed scan. Label the schematic animation when channel data is unavailable.

## 3.0.1

- Clarify that the linked Deco is unknown when Home Assistant reports a connection type but provides no identifiable uplink Deco.
- Label the dashboard's latest known Wi-Fi advice when no new scan result was reported. Show the scan request acknowledgment in the popup when Deco confirms receipt.
- Update both messages in English, Dutch, German and French.

## 3.0.0

- **Breaking change.** The Wi-Fi scan and optimization monitor and the guest and IoT switches now require dkwolf1/ha-deco v4.2.0-beta.2 or later. Older versions can still display reported channels, widths and network status. [ha-deco v4.2.0-beta.2](https://github.com/dkwolf1/ha-deco/releases/tag/v4.2.0-beta.2)
- Add guest and IoT network controls for administrators when compatible Deco switches are available on the selected mesh.
- Show live Wi-Fi advice beside the current channels when the monitor is available.
- Use a stacked mesh diagram on narrow cards. Draw links only for reported connections that can be matched to a Deco.
- Collapse detailed diagnostics by default and move selected Deco details higher on the card.
- Show mesh names in the card editor and identify the selected mesh next to the Wi-Fi monitor.
- Update the desktop and mobile screenshots and document Wi-Fi compatibility in English, Dutch, German and French. [Card wiki](https://github.com/dkwolf1/ha-tplink-card/wiki)

## 2.0.0

### Breaking change for Wi-Fi preview builds

- The **Wi-Fi scan and optimization** button now requires [dkwolf1/ha-deco v4.2.0-beta.1 or later](https://github.com/dkwolf1/ha-deco/releases/tag/v4.2.0-beta.1) and compatible Wi-Fi entities for the selected mesh. The card checks the installed version through Home Assistant. Earlier versions can still display the main Deco's channel readings when available.

### Added

- Show the main Deco's reported Wi-Fi channels and widths on the dashboard and in the experimental Wi-Fi popup.
- Show Deco's reported scan status, require a second manual click to optimize, and compare reported channel readings afterward.
- Document the Wi-Fi feature and its requirements in English, Dutch, German, and French.

## 1.8.0

- Add German and French throughout the dashboard card, editor, and client controls, including confirmations, errors, and accessibility labels.
- Choose the language from your Home Assistant profile. English and Dutch remain available, and English is the fallback for other languages.
- Format dates, numbers, and units for each supported language. Long German and French labels wrap on compact cards.

## 1.7.0

- Add English throughout the dashboard card, editor, client controls, and accessibility labels.
- Follow the Home Assistant profile language. Use Dutch for Dutch profiles and English for other languages.
- Localize chart labels, dates, and number formatting. Existing card settings carry over.

## 1.6.0

Home Assistant administrators can now rename connected clients directly on the Deco from the card.

- Enable **Deco-clients hernoemen toestaan** in the card editor or set `client_rename: true`. Renaming is off by default and independent of blocking.
- The rename dialog checks the client's mesh and MAC, accepts names up to 32 UTF-8 bytes, and asks for confirmation. The card shows any action error and uses the new name once Home Assistant reports it. The entity ID stays the same.
- Renaming requires a version of [ha-deco](https://github.com/dkwolf1/ha-deco) that provides `tplink_deco.rename_client`. Blocking and unblocking remain available on supported older versions.

## 1.5.0

- Add optional administrator controls for blocking and unblocking known clients through ha-deco v4.0.0 or later.
- Confirm a block before sending it and show the result verified by Deco or the reported error.

## 1.4.0

- Default to the full section width and fit the card height to its content in Home Assistant.
- Switch the automatic layout to two columns when the card is at least 800 px wide. Keep explicit Compact and Expanded layouts.

## 1.3.1

- Use ha-tplink-card as the name in Marketplace, the Home Assistant card picker, and the documentation.
- Preserve the existing card type, dashboard configuration, and JavaScript resource filename.

## 1.3.0

- Prepared the card as a standalone dashboard repository with a single distributable module and Marketplace metadata.
- Moved Deco details under the diagnostic table in wide mode. Compact mode shows them below the topology.
- Added a time scale, units and sample inspection by pointer, touch and keyboard to the Recorder chart.
- Counted unclassified active client connections and made the list of available client names expandable.
- Showed the last successful update and formatted longer coordinator response times in seconds.

## 1.2.0

- Parsed Home Assistant Recorder responses by entity ID. Automatic and manual sensor sources now agree across chart and live traffic.
- Preserved unknown values when no readings were available and refreshed details when client information changed.
- Balanced the wide layout and allowed longer Deco labels to wrap.

## 1.1.0

- Added a wide layout with a compact fallback for narrow cards.
