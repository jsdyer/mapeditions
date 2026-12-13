"""Review an OCUL map index. Never overwrite the published edition on failure."""
import argparse
import datetime
import json
from pathlib import Path
import re
from urllib.request import urlopen

INDEX = "https://topomaps.scholarsportal.info/combined_namesort.json"
SCANS = "https://topomaps.scholarsportal.info/map-images/"


def extract(data, edition):
    rows, seen = [], set()
    for item in data:
        key = item["fullname"]
        year = item["year"].strip()
        title = " ".join(item["title"].split())
        sheet = " ".join(item["sheet"].split())
        if (not re.fullmatch(r"HTDP(25K|63360K)[a-zA-Z0-9_ -]+TIFF", key)
                or not re.fullmatch(r"19\d{2}(-\d{2})?", year) or key in seen
                or not title or not sheet):
            raise ValueError(f"Verify source row {key}")
        seen.add(key)
        rows.append(dict(id=key, name=title, year=year, sheet=sheet,
                         scale=25000 if key.startswith("HTDP25K") else 63360))
    return dict(checked=edition, source=INDEX, scans=SCANS, records=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--fetch", action="store_true")
    source.add_argument("--source", type=Path)
    parser.add_argument("--date", type=datetime.date.fromisoformat)
    parser.add_argument("--out", type=Path, default=Path("candidate.json"))
    args = parser.parse_args()
    if args.fetch:
        with urlopen(INDEX, timeout=45) as r:
            raw = r.read()
    else:
        if not args.date:
            parser.error("Supply the capture date with --date")
        raw = args.source.read_bytes()
    index = extract(json.loads(raw), str(args.date or datetime.date.today()))
    records = index["records"]
    if len(records) < 1088:
        raise ValueError("Review the smaller source collection")
    if args.out.resolve() == Path(__file__).resolve().parents[1] / "web/catalogue.json":
        parser.error("Write a candidate and review it before replacing the published index")
    args.out.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")
    print(len(records), "map scans written to", args.out)
