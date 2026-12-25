import json
import time
from urllib.error import URLError, HTTPError
from urllib.request import Request, urlopen
from urllib.parse import quote

BASE = "https://sensored.imhpa.gob.pa/oapi"
IDS = ["urn:wmo:md:pa-imhpa:imhpa_synop", "urn:wmo:md:pa-imhpa:imhpa_mech_synop"]

def read(url):
    for attempt in range(4):
        try:
            # IMHPA rejects the anonymous default client; identify the project.
            with urlopen(Request(url, headers={"User-Agent": "DeltaX-Meteorology/1.0", "Accept": "application/json"}), timeout=60) as response:
                return json.load(response)
        except (URLError, TimeoutError) as exc:
            if attempt == 3 or (isinstance(exc, HTTPError) and exc.code not in (408, 429, 500, 502, 503, 504)):
                raise
            time.sleep(2 ** attempt)

if __name__ == "__main__":
    collections = read(BASE + "/collections?f=json")
    available = {c["id"] for c in collections["collections"]}
    for identifier in IDS:
        if identifier not in available:
            print(json.dumps({"collection": identifier, "status": "not advertised"}))
            continue
        payload = read(BASE + "/collections/" + quote(identifier, safe="") + "/items?f=json&sortby=-reportTime&limit=1")
        print(json.dumps({"collection": identifier, "numberReturned": payload.get("numberReturned"), "features": payload.get("features", [])}, ensure_ascii=False))
