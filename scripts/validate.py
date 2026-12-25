"""Check the publication and offline copy after 'npm run review' with Python 3.10+."""

import base64
import csv
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

from build_california import build, SOURCE

DIST = Path("dist")
ORIGIN = "https://ownedbyanthropic.com"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = set()
        self.links = []
        self.canonicals = []
        self.tags = []
        self.raw = path.read_text(encoding="utf-8")
        self.feed(self.raw)
        self.close()

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        self.tags.append(tag)
        if "id" in fields:
            self.ids.add(fields["id"])
        if fields.get("rel") == "canonical":
            self.canonicals.append(fields["href"])
        for attr in ("href", "src"):
            value = fields.get(attr, "")
            if value.startswith("/"):
                self.links.append(value)


def check_pages():
    pages = {}
    for file in DIST.rglob("*.html"):
        key = "/" + file.relative_to(DIST).with_suffix("").as_posix()
        key = "/" if key == "/index" else key
        page = pages[key] = Page(file)
        assert page.canonicals == [ORIGIN + key], key
        assert page.tags.count("h1") == page.tags.count("title") == 1, key
        assert page.raw.count('name="description"') == 1, key
        assert "adsbygoogle" not in page.raw, key
        if key.startswith("/p/"):
            assert 'class="receipt-story' in page.raw, key
        if key.startswith("/research/"):
            assert 'class="sources"' in page.raw and "article" in page.tags, key
    for key, page in pages.items():
        for link in page.links:
            url = urlsplit(link)
            if url.path in pages:
                assert not url.fragment or url.fragment in pages[url.path].ids, (key, link)
            else:
                assert (DIST / url.path[1:]).is_file(), (key, link)
    entries = ElementTree.parse(DIST / "sitemap.xml").findall(".//{*}loc")
    assert {x.text for x in entries} == {ORIGIN + k for k in pages if k != "/404"}
    assert len(entries) == len(pages) - 1
    feed = ElementTree.parse(DIST / "feed.xml").findall(".//item")
    assert feed and len({x.findtext("guid") for x in feed}) == len(feed)
    assert all(x.findtext("link").removeprefix(ORIGIN) in pages for x in feed)
    print(f"Checked {len(entries)} published routes plus 404 and {len(feed)} feed items.")
    return pages


def check_records(pages, federal, ca):
    assert ca == build(read_json(SOURCE)), "Rebuild the state records from the reviewed source"
    assert ca["contributor"] == "Anthropic PBC"
    expected = {}
    for campaign in ca["campaigns"]:
        page = pages["/california/" + campaign["slug"]]
        for tx in campaign["receipts"]:
            assert tx["id"] in page.raw and tx["id"] not in expected
            expected[tx["id"]] = (
                campaign["committeeId"], tx["date"], tx["amount"], tx["source"], tx["type"]
            )
    with (DIST / "data/california-receipts.csv").open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == len(expected)
    for row in rows:
        assert row["Contributor"] == ca["contributor"]
        assert expected.pop(row["Transaction ID"]) == (
            row["Committee ID"], row["Date"], int(row["USD"]), row["State ledger"],
            {"Regular": "regular", "Late notice (provisional)": "late"}[row["Status"]]
        )
    assert not expected
    for p in federal["politicians"]:
        assert "/p/" + p["slug"] in pages
    print(f'Checked {len(rows)} state receipts and {len(federal["politicians"])} federal profiles.')


def check_review(federal, ca):
    page = Page(Path("review/Owned-by-Anthropic-Review.html"))
    assert page.tags.count("script") == 2 and "<script src=" not in page.raw
    assert "adsbygoogle" not in page.raw and "googlesyndication.com" not in page.raw
    data = json.loads(re.search(r'id="review-data">(.*?)</script>', page.raw, re.S)[1])
    assert data["data"] == {"federal": federal, "ca": ca}
    assert "Disable ads on this site" not in data["report"]
    for url, blob in {**data["files"], **data["portraits"]}.items():
        assert base64.b64decode(blob.split(",", 1)[1]) == (DIST / url[1:]).read_bytes(), url
    print("Offline data, downloads, local portraits and ad isolation passed.")


if __name__ == "__main__":
    federal = read_json(DIST / "data/disclosures.json")
    ca = read_json(DIST / "data/california.json")
    check_records(check_pages(), federal, ca)
    check_review(federal, ca)
