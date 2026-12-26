import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from publish_observations import document, imhpa_observations, metar_observations, metar_rows

NOW = datetime(2026, 12, 26, 9, 40, tzinfo=timezone.utc)


def metar(hours_ago=1, **extra):
    t = NOW - timedelta(hours=hours_ago)
    return {"icaoId": "MPTO", "name": "Tocumen Intl, PA, PA", "obsTime": int(t.timestamp()), "lat": 9.056,
            "lon": -79.391, "temp": 25, "dewp": 23, "wdir": "VRB", "wspd": 2, "altim": 1011, "rawOb": "METAR", **extra}


def synop(name, value, units, time="2026-12-26T03:00:00Z"):
    return {"geometry": {"coordinates": [-82.4167, 8.4, 27.0]},
            "properties": {"name": name, "value": value, "units": units, "reportTime": time,
                           "reportId": "r", "wigos_station_identifier": "s"}}


class ObservationTests(unittest.TestCase):
    def test_only_numeric_values_are_published(self):
        rows = metar_observations("PA", [metar()], NOW)
        self.assertEqual([(o["value"], o["unit"]) for o in rows], [(25, "°C"), (23, "°C"), (2, "kt"), (1011, "hPa")])

    def test_calm_wind_is_a_measurement_without_direction(self):
        rows = metar_observations("PA", [metar(wspd=0, wdir=0)], NOW)
        self.assertEqual([o["value"] for o in rows], [25, 23, 0, 1011])

    def test_neighbouring_countries_are_discarded(self):
        self.assertEqual(metar_observations("PA", [metar(name="Apartado Arpt, AN, CO")], NOW), [])

    def test_latest_report_wins_and_old_ones_expire(self):
        rows = metar_observations("PA", [metar(3, temp=20), metar(1), metar(30, icaoId="MPDA")], NOW)
        self.assertEqual({(o["site"], o["time"]) for o in rows}, {("Tocumen Intl (MPTO)", "2026-12-26T08:40:00Z")})
        self.assertEqual(rows[0]["value"], 25)

    def test_truncated_answer_is_requested_in_smaller_areas(self):
        sizes = iter([400, 250, 230])
        self.assertEqual(len(metar_rows((-18, -81, 0, -68), lambda url: [{}] * next(sizes))), 480)
        with self.assertRaises(RuntimeError):
            metar_rows((-18, -81, 0, -68), lambda url: [{}] * 400)

    def test_future_synop_report_is_rejected(self):
        rows = imhpa_observations([synop("air_temperature", 29.0, "Celsius"),
                                   synop("air_temperature", 1.0, "Celsius", "2026-12-26T22:00:00Z")], {"s": "David"}, NOW)
        self.assertEqual([(o["value"], o["time"], o["site"], o["lat"], o["lon"]) for o in rows],
                         [(29.0, "2026-12-26T03:00:00Z", "David (s)", 8.4, -82.4167)])

    def test_missing_values_and_precipitation_without_period_are_not_published(self):
        self.assertEqual(imhpa_observations([synop("air_temperature", None, "Celsius"),
                                             synop("total_precipitation_or_total_water_equivalent", 0.0, "kg m-2")], {}, NOW), [])

    def test_unit_change_stops_the_publication(self):
        with self.assertRaises(ValueError):
            imhpa_observations([synop("air_temperature", 300.0, "K")], {}, NOW)

    def test_absent_country_keeps_the_previous_file(self):
        with self.assertRaises(RuntimeError):
            document(metar_observations("PA", [metar()], NOW), NOW)


if __name__ == "__main__":
    unittest.main()
