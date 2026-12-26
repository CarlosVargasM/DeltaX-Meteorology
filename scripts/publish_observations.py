"""Publish data/meteorology.json with real surface-station observations only.

Sources, both public and without credentials:
- METAR reports served by NOAA/NWS Aviation Weather Center (PA, SV, PE, DO).
- IMHPA manual SYNOP reports served by the Panama WIS2 node (CC0).

The automatic IMHPA collection (imhpa_synop) is NOT published: its reportTime is
labelled UTC but behaves as Panama local time (on 2026-12-25 it reported 33 C at
05:00 local, and its pressure curve matches the manual reports only when moved
5 hours). Re-stamping it would be an inference, so it stays out until the source
corrects it.
"""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote, urlencode

from wis2_probe import BASE, read

ROOT = Path(__file__).resolve().parents[1]
OUTPUTS = [ROOT / "data/meteorology.json", ROOT / "docs/data/meteorology.json"]
WINDOW = timedelta(hours=24)
# south, west, north, east; neighbouring countries are discarded by station name.
BOXES = {
    "PA": (7.0, -83.1, 9.8, -77.1),
    "SV": (13.0, -90.2, 14.5, -87.6),
    "PE": (-18.5, -81.5, 0.1, -68.6),
    "DO": (17.4, -72.1, 20.0, -68.2),
}
METAR = "https://aviationweather.gov/api/data/metar"
METAR_SOURCE = "METAR / NOAA AWC"
METAR_LIMIT = 400  # the service silently truncates longer answers
METAR_FIELDS = {
    "temp": ("Temperatura / Temperature", "°C"),
    "dewp": ("Punto de rocío / Dew point", "°C"),
    "wdir": ("Dirección del viento / Wind direction", "°"),
    "wspd": ("Viento / Wind speed", "kt"),
    "wgst": ("Ráfaga / Wind gust", "kt"),
    "altim": ("Presión QNH / QNH pressure", "hPa"),
}
IMHPA_COLLECTION = "urn:wmo:md:pa-imhpa:imhpa_mech_synop"
IMHPA_SOURCE = "IMHPA WIS2 / SYNOP manual"
# Precipitation is left out: the reports carry two totals without their period.
IMHPA_FIELDS = {
    "air_temperature": ("Temperatura / Temperature", "Celsius", "°C"),
    "dewpoint_temperature": ("Punto de rocío / Dew point", "Celsius", "°C"),
    "relative_humidity": ("Humedad relativa / Relative humidity", "%", "%"),
    "wind_direction": ("Dirección del viento / Wind direction", "deg", "°"),
    "wind_speed": ("Viento / Wind speed", "m/s", "m/s"),
    "non_coordinate_pressure": ("Presión en estación / Station pressure", "hPa", "hPa"),
    "pressure_reduced_to_mean_sea_level": ("Presión a nivel del mar / Sea-level pressure", "hPa", "hPa"),
    "horizontal_visibility": ("Visibilidad / Visibility", "m", "m"),
    "cloud_cover_total": ("Nubosidad total / Total cloud cover", "%", "%"),
}


def iso(t):
    return t.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def usable(t, now):
    """Reports dated in the future are source errors; old ones are not current."""
    return now - WINDOW <= t <= now


def latest(reports):
    """Keep the most recent (station, time, payload) of every station."""
    out = {}
    for station, t, payload in reports:
        if station not in out or t > out[station][0]:
            out[station] = (t, payload)
    return [(s, *out[s]) for s in sorted(out)]


def metar_rows(box, fetch=read):
    south, west, north, east = box
    rows = fetch(METAR + "?" + urlencode({"format": "json", "hours": 24, "bbox": f"{south},{west},{north},{east}"})) or []
    if len(rows) < METAR_LIMIT:
        return rows
    if north - south < 0.5:
        raise RuntimeError(f"Truncated METAR answer for {box}")
    middle = (south + north) / 2
    return metar_rows((south, west, middle, east), fetch) + metar_rows((middle, west, north, east), fetch)


def metar_observations(country, rows, now):
    reports = []
    for m in rows:
        if m["name"].rsplit(",", 1)[-1].strip() != country:
            continue
        t = datetime.fromtimestamp(m["obsTime"], timezone.utc)
        if usable(t, now):
            reports.append((m["icaoId"], t, m))
    return [
        {"country": country, "site": f"{m['name'].split(',')[0]} ({station})", "source": METAR_SOURCE,
         "time": iso(t), "kind": "station", "lat": m["lat"], "lon": m["lon"],
         "variable": label, "value": m[key], "unit": unit, "raw": m["rawOb"]}
        for station, t, m in latest(reports)
        for key, (label, unit) in METAR_FIELDS.items()
        # 00000KT means calm: there is no direction to publish.
        if number(m.get(key)) and not (key == "wdir" and m.get("wspd") == 0)
    ]


def imhpa_observations(features, names, now):
    grouped = {}
    for f in features:
        p = f["properties"]
        t = datetime.fromisoformat(p["reportTime"].replace("Z", "+00:00"))
        if usable(t, now):
            grouped.setdefault((p["wigos_station_identifier"], t), {})[p["name"]] = f
    out = []
    for station, t, found in latest((s, t, v) for (s, t), v in grouped.items()):
        for key, (label, source_unit, unit) in IMHPA_FIELDS.items():
            f = found.get(key)
            if f is None or not number(f["properties"]["value"]):
                continue
            if f["properties"]["units"] != source_unit:
                raise ValueError(f"Unexpected unit for {key}: {f['properties']['units']}")
            lon, lat = f["geometry"]["coordinates"][:2]
            out.append({"country": "PA", "site": f"{names.get(station, 'WIGOS')} ({station})",
                        "source": IMHPA_SOURCE, "time": iso(t), "kind": "station", "lat": lat, "lon": lon,
                        "variable": label, "value": f["properties"]["value"], "unit": unit,
                        "report_id": f["properties"]["reportId"]})
    return out


def collect(now):
    stations = read(f"{BASE}/collections/stations/items?f=json&limit=500")["features"]
    names = {f["properties"]["wigos_station_identifier"]: f["properties"]["name"] for f in stations}
    page = read(f"{BASE}/collections/{quote(IMHPA_COLLECTION, safe='')}/items?"
                + urlencode({"f": "json", "limit": 5000, "datetime": iso(now - WINDOW) + "/.."}))
    if page["numberReturned"] < page["numberMatched"]:
        raise RuntimeError("Incomplete IMHPA response")
    observations = imhpa_observations(page["features"], names, now)
    for country, box in BOXES.items():
        observations += metar_observations(country, metar_rows(box), now)
    return observations


def document(observations, now):
    missing = sorted(set(BOXES) - {o["country"] for o in observations})
    if missing:
        raise RuntimeError(f"No current observations for {missing}; the published file is kept")
    return {
        "generated_at": iso(now),
        "sources": [
            {"name": METAR_SOURCE, "url": METAR, "scope": "latest report of each station in the last 24 h"},
            {"name": IMHPA_SOURCE, "url": f"{BASE}/collections/{IMHPA_COLLECTION}", "license": "CC0-1.0",
             "scope": "latest report of each station in the last 24 h; precipitation omitted (period not stated)"},
        ],
        "observations": observations,
        # No numeric public volume scan was found; GLM lightning lives in the central archive.
        "radarVolumes": [],
        "terrain": "https://raw.githubusercontent.com/CarlosVargasM/DeltaX-EarthEngine/shared-satellite-archive/data/dem.json",
        "lightning": [],
    }


if __name__ == "__main__":
    now = datetime.now(timezone.utc)
    text = json.dumps(document(collect(now), now), ensure_ascii=False, indent=1, allow_nan=False) + "\n"
    for path in OUTPUTS:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")
    for o in json.loads(text)["observations"]:
        print(o["country"], o["time"], o["site"], o["variable"], o["value"], o["unit"], sep=" | ")
