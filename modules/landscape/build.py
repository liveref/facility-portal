"""Build the staff page locally from the approved GreenCare source and template."""
import argparse
import base64
import json
import re
from pathlib import Path


def extract_assets(source):
    assets = {}
    for name in ("features", "historicAreas"):
        matches = re.findall(r"^const " + name + r"=(\[.*\]);$", source, re.MULTILINE)
        if len(matches) != 1 or not isinstance(json.loads(matches[0]), list):
            raise ValueError(f"Expected one array: {name}")
        assets[name] = matches[0]
    images = re.findall(r'<img alt="단지 식재계획도" src="(data:image/png;base64,[^"]+)">', source)
    if len(images) != 1:
        raise ValueError("Expected one planting plan")
    if not base64.b64decode(images[0].split(",", 1)[1], validate=True).startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError("Expected a PNG planting plan")
    assets["plan"] = images[0]
    return assets


def build(source, output):
    template = Path(__file__).with_name("staff.template.html").read_text(encoding="utf-8")
    for name, value in extract_assets(source.read_text(encoding="utf-8")).items():
        marker = "{{PRIVATE_" + name + "}}"
        if template.count(marker) != 1:
            raise ValueError(f"Expected one placeholder: {name}")
        if name != "plan" and "</script" in value.lower():
            raise ValueError("Invalid embedded script delimiter")
        template = template.replace(marker, value)
    with output.open("x", encoding="utf-8", newline="") as page:
        page.write(template)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.source, args.output)
