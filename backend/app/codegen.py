"""Turn detected UI elements into a responsive HTML page and an equivalent React component.

Pipeline
1. Normalise element classes into a small set of kinds (button, card, navbar, ...).
2. Build a containment tree: elements inside a container (navbar, card...) become its
   children; elements inside a leaf (text inside a button) are absorbed into it.
3. Lay every level out with recursive XY-cut: split into vertical stacks where horizontal
   gaps exist, into rows where vertical gaps exist, and fall back to absolute positioning
   only for overlapping elements.
4. Sample the screenshot for colours, borders and corner radii; embed crops for images.
5. Emit one stylesheet plus HTML and JSX markup that share it.

Horizontal metrics are percentages of the parent (so the page reflows), vertical spacing
is in pixels, and font sizes scale down with the viewport.
"""

from __future__ import annotations

import base64
import html as html_lib
import io
import json
import math
import time
from dataclasses import dataclass, field
from typing import Iterable, Union

from PIL import Image

# ======================================================================================
# Element kinds
# ======================================================================================

KIND_ALIASES: dict[str, set[str]] = {
    "nav": {"navbar", "nav", "header", "topbar", "top_bar", "appbar", "app_bar", "navigation", "menu_bar", "toolbar"},
    "aside": {"sidebar", "side_bar", "aside", "drawer", "sidenav", "side_nav"},
    "footer": {"footer"},
    "container": {
        "card", "panel", "container", "section", "modal", "dialog", "form", "box", "group",
        "list", "list_item", "menu", "hero", "banner", "popup", "tile", "background",
        "alert", "notification", "calendar", "carousel", "tooltip",
    },
    "heading": {"heading", "text_heading", "title", "headline", "h1", "h2", "h3", "h4", "h5", "h6", "header_text"},
    "text": {"text", "paragraph", "p", "caption", "description", "subtitle", "body_text", "text_block", "span"},
    "button": {"button", "btn", "cta", "submit", "icon_button", "utility_button"},
    "input": {"input", "textfield", "text_field", "textbox", "text_box", "search", "searchbar", "search_bar",
              "search_field", "textarea", "text_area", "select", "dropdown", "combobox", "date_picker",
              "date_time_picker", "edittext", "slider", "stepper"},
    "checkbox": {"checkbox", "check_box", "radio", "radio_button", "switch", "toggle"},
    "link": {"link", "anchor", "menu_item", "nav_item", "nav_link", "tab", "breadcrumb", "pagination", "page_control"},
    "image": {"image", "img", "picture", "photo", "avatar", "illustration", "logo", "thumbnail", "video", "map", "chart"},
    "icon": {"icon", "glyph", "symbol", "app_icon", "file_icon", "rating_indicator"},
    "table": {"table", "data_table", "datagrid", "data_grid", "spreadsheet"},
    "badge": {"badge", "label", "tag", "chip", "pill", "status", "progress_bar"},
}
_ALIAS_TO_KIND = {alias: kind for kind, aliases in KIND_ALIASES.items() for alias in aliases}

CONTAINER_KINDS = {"nav", "aside", "footer", "container"}
TEXT_KINDS = {"heading", "text", "link", "badge"}


def normalize_kind(raw_type: str) -> str:
    key = raw_type.strip().lower().replace("-", "_").replace(" ", "_")
    return _ALIAS_TO_KIND.get(key, "block")


# ======================================================================================
# Geometry
# ======================================================================================


@dataclass
class Box:
    x: float
    y: float
    w: float
    h: float

    @property
    def x2(self) -> float:
        return self.x + self.w

    @property
    def y2(self) -> float:
        return self.y + self.h

    @property
    def area(self) -> float:
        return self.w * self.h

    @property
    def cx(self) -> float:
        return self.x + self.w / 2


def intersection(a: Box, b: Box) -> float:
    w = min(a.x2, b.x2) - max(a.x, b.x)
    h = min(a.y2, b.y2) - max(a.y, b.y)
    return w * h if w > 0 and h > 0 else 0.0


def bbox_of(boxes: Iterable[Box]) -> Box:
    items = list(boxes)
    x, y = min(b.x for b in items), min(b.y for b in items)
    return Box(x, y, max(b.x2 for b in items) - x, max(b.y2 for b in items) - y)


@dataclass
class El(Box):
    id: int = 0
    kind: str = "block"
    raw_type: str = ""
    text: str = ""
    confidence: float = 1.0
    children: list["El"] = field(default_factory=list, repr=False, compare=False)
    parent: "El | None" = field(default=None, repr=False, compare=False)


@dataclass
class Group(Box):
    mode: str = "stack"  # stack | row | abs
    items: list["Node"] = field(default_factory=list)


Node = Union[El, Group]


# ======================================================================================
# Tree + layout
# ======================================================================================


def build_tree(elements: list[El]) -> list[El]:
    """Nest elements by containment. Returns the top-level elements."""
    ordered = sorted(elements, key=lambda e: e.area, reverse=True)
    placed: list[El] = []
    roots: list[El] = []
    for el in ordered:
        if any(p.kind == el.kind and _iou(p, el) > 0.9 for p in placed):
            continue  # duplicate box
        parent = None
        for candidate in placed:
            if candidate.area >= el.area and intersection(candidate, el) >= 0.85 * el.area:
                if parent is None or candidate.area < parent.area:
                    parent = candidate
        if parent is None:
            roots.append(el)
            placed.append(el)
        elif parent.kind in CONTAINER_KINDS or (parent.kind == "block" and parent.area > 4 * el.area):
            el.parent = parent
            parent.children.append(el)
            placed.append(el)
        else:
            # Absorbed into a leaf (e.g. text inside a button): keep its text, drop the box.
            if el.text and not parent.text and parent.kind not in {"image", "table"}:
                parent.text = el.text
    return roots


def _iou(a: Box, b: Box) -> float:
    inter = intersection(a, b)
    return inter / (a.area + b.area - inter + 1e-9)


def _split(items: list[Node], axis: str) -> list[list[Node]]:
    """Split items into groups separated by gaps along `axis` ('y' = rows of a stack)."""
    spans = []
    for item in items:
        start, end = (item.y, item.y2) if axis == "y" else (item.x, item.x2)
        tol = min(4.0, (end - start) * 0.15)
        spans.append((start + tol, max(start + tol, end - tol), item))
    spans.sort(key=lambda s: (s[0], s[1]))
    groups: list[list[Node]] = []
    current_end = -math.inf
    for start, end, item in spans:
        if groups and start < current_end:
            groups[-1].append(item)
            current_end = max(current_end, end)
        else:
            groups.append([item])
            current_end = end
    return groups


def layout(items: list[Node]) -> Node:
    if len(items) == 1:
        return items[0]
    rows = _split(items, "y")
    if len(rows) > 1:
        return _group("stack", [layout(sorted(r, key=lambda n: n.x)) for r in rows])
    cols = _split(items, "x")
    if len(cols) > 1:
        return _group("row", [layout(c) for c in cols])
    return _group("abs", sorted(items, key=lambda n: (n.y, n.x)))


def _group(mode: str, items: list[Node]) -> Group:
    b = bbox_of(items)
    return Group(b.x, b.y, b.w, b.h, mode=mode, items=items)


# ======================================================================================
# Colour sampling
# ======================================================================================

RGB = tuple[int, int, int]


def hex_color(c: RGB) -> str:
    return "#{:02x}{:02x}{:02x}".format(*c)


def distance(a: RGB, b: RGB) -> float:
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))


def luminance(c: RGB) -> float:
    def channel(v: int) -> float:
        s = v / 255
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    r, g, b = (channel(v) for v in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: RGB, b: RGB) -> float:
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def shade(c: RGB, amount: float) -> RGB:
    """Darken (amount<0) or lighten (amount>0) a colour."""
    if amount >= 0:
        return tuple(round(v + (255 - v) * amount) for v in c)  # type: ignore[return-value]
    return tuple(round(v * (1 + amount)) for v in c)  # type: ignore[return-value]


class Sampler:
    def __init__(self, image: Image.Image) -> None:
        self.image = image
        self.pixels = image.load()
        self.width, self.height = image.size

    def palette(self, box: Box, colors: int = 6) -> list[tuple[float, RGB]]:
        crop = self._crop(box)
        if crop is None:
            return []
        crop.thumbnail((64, 64))
        quant = crop.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
        pal = quant.getpalette() or []
        counts = quant.getcolors() or []
        total = sum(c for c, _ in counts) or 1
        result = [(count / total, tuple(pal[i * 3 : i * 3 + 3])) for count, i in counts]
        result.sort(key=lambda r: r[0], reverse=True)
        return result  # type: ignore[return-value]

    def background(self, box: Box) -> RGB:
        pal = self.palette(box)
        return pal[0][1] if pal else (255, 255, 255)

    def foreground(self, box: Box, bg: RGB) -> RGB:
        best, best_contrast = None, 0.0
        for share, color in self.palette(box):
            if share < 0.03:
                continue
            ratio = contrast(color, bg)
            if ratio > best_contrast:
                best, best_contrast = color, ratio
        if best is None or best_contrast < 1.8:
            return (17, 24, 39) if luminance(bg) > 0.4 else (248, 250, 252)
        return best

    def edge_color(self, box: Box) -> RGB | None:
        """Median colour of the middle part of the box outline."""
        if box.w < 8 or box.h < 8:
            return None
        samples: list[RGB] = []
        steps = 12
        for i in range(steps):
            t = 0.2 + 0.6 * i / (steps - 1)
            px, py = box.x + box.w * t, box.y + box.h * t
            samples += [self.at(px, box.y + 1), self.at(px, box.y2 - 2), self.at(box.x + 1, py), self.at(box.x2 - 2, py)]
        return tuple(sorted(s[ch] for s in samples)[len(samples) // 2] for ch in range(3))  # type: ignore[return-value]

    def corner_radius(self, box: Box, fill: RGB) -> float:
        """Estimate the corner radius by walking the diagonal until the fill colour starts."""
        limit = int(min(box.w, box.h) * 0.3)
        if limit < 2:
            return 0.0
        corners = [(box.x, box.y, 1, 1), (box.x2 - 1, box.y, -1, 1), (box.x, box.y2 - 1, 1, -1), (box.x2 - 1, box.y2 - 1, -1, -1)]
        radii = []
        for cx, cy, dx, dy in corners:
            steps = 0
            while steps < limit and distance(self.at(cx + dx * steps, cy + dy * steps), fill) > 40:
                steps += 1
            radii.append(steps / 0.293 if steps > 0 else 0.0)
        radii.sort()
        radius = (radii[1] + radii[2]) / 2  # robust to one noisy corner
        if radius >= min(box.w, box.h) / 2 - 1:
            return min(box.w, box.h) / 2  # pill / circle
        return min(radius, 32.0)

    def at(self, x: float, y: float) -> RGB:
        xi = min(max(int(x), 0), self.width - 1)
        yi = min(max(int(y), 0), self.height - 1)
        return self.pixels[xi, yi][:3]

    def _crop(self, box: Box) -> Image.Image | None:
        x1, y1 = max(0, int(box.x)), max(0, int(box.y))
        x2, y2 = min(self.width, int(math.ceil(box.x2))), min(self.height, int(math.ceil(box.y2)))
        if x2 - x1 < 1 or y2 - y1 < 1:
            return None
        return self.image.crop((x1, y1, x2, y2))

    def crop_data_uri(self, box: Box, max_side: int, fmt: str) -> str | None:
        crop = self._crop(box)
        if crop is None:
            return None
        crop.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        buffer = io.BytesIO()
        if fmt == "png":
            crop.save(buffer, "PNG", optimize=True)
        else:
            crop.save(buffer, "JPEG", quality=82, optimize=True, progressive=True)
        return f"data:image/{'png' if fmt == 'png' else 'jpeg'};base64,{base64.b64encode(buffer.getvalue()).decode()}"


# ======================================================================================
# Output tree
# ======================================================================================


@dataclass
class H:
    tag: str
    classes: list[str] = field(default_factory=list)
    attrs: dict[str, str] = field(default_factory=dict)
    text: str | None = None
    children: list["H"] = field(default_factory=list)


VOID_TAGS = {"img", "input", "br", "hr"}
JSX_ATTRS = {"class": "className", "for": "htmlFor", "readonly": "readOnly", "tabindex": "tabIndex"}

BASE_CSS = """*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:%(page_bg)s;color:%(page_fg)s;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;line-height:1.4;-webkit-font-smoothing:antialiased}
.fs-page{position:relative;display:flex;flex-direction:column;width:100%%;max-width:%(width)spx;min-height:%(height)spx;margin:0 auto;overflow-x:hidden}
.fs-stack,.fs-box{display:flex;flex-direction:column}
.fs-row{display:flex;flex-direction:row;align-items:flex-start}
.fs-row>*{flex:0 1 auto;min-width:0}
.fs-abs{position:relative}
.fs-abs>*{position:absolute}
.fs-text{margin:0;overflow-wrap:anywhere}
.fs-btn{display:inline-flex;align-items:center;justify-content:center;gap:.4em;border:0;padding:0 .75em;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs-link{display:flex;align-items:center;gap:1.5em;text-decoration:none;white-space:nowrap;overflow:hidden}
.fs-link a{color:inherit;text-decoration:none}
.fs-link a:hover,a.fs-link:hover{text-decoration:underline}
.fs-input{display:block;font:inherit;padding:0 .85em;outline:none}
.fs-input:focus{box-shadow:0 0 0 3px rgba(99,102,241,.35)}
.fs-check{margin:0}
.fs-badge{display:inline-flex;align-items:center;justify-content:center;padding:0 .7em;font-weight:600;white-space:nowrap;overflow:hidden}
.fs-img{display:block;object-fit:cover}
.fs-table{width:100%%;border-collapse:collapse;font-size:14px}
.fs-table th,.fs-table td{padding:.65em .9em;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fs-table th{font-weight:600}
@media (max-width:640px){.fs-row.fs-wrap{flex-wrap:wrap}.fs-row.fs-wrap>*{width:100%%!important;margin-left:0!important}.fs-row.fs-wrap>*+*{margin-top:12px!important}}
"""

HEADING_WORDS = "Build better products faster with a modern platform for ambitious teams everywhere".split()
TEXT_WORDS = (
    "Design ship and iterate on beautiful interfaces with tools your whole team will love "
    "Collaborate in real time automate the busywork and focus on what matters most"
).split()
LINK_WORDS = ["Features", "Pricing", "Docs", "Blog", "About", "Contact"]
TABLE_HEADERS = ["Name", "Status", "Date", "Owner", "Amount", "Actions"]
TABLE_ROWS = [
    ["Acme Corp", "Active", "Mar 12, 2026", "Maya Chen", "$4,200", "View"],
    ["Globex", "Pending", "Mar 10, 2026", "Liam Patel", "$1,850", "View"],
    ["Initech", "Active", "Mar 08, 2026", "Ava Kim", "$7,310", "View"],
    ["Umbrella", "Paused", "Mar 05, 2026", "Noah Diaz", "$920", "View"],
    ["Hooli", "Active", "Mar 02, 2026", "Emma Ross", "$3,475", "View"],
]


def px(v: float) -> str:
    v = round(v, 1)
    return "0" if v == 0 else f"{v:g}px"


def pct(v: float) -> str:
    v = round(v * 100, 3)
    return "0" if v == 0 else f"{v:g}%"


def fluid_font(size: float, page_width: float, minimum: float = 11.0) -> str:
    size = round(size, 1)
    low = round(max(minimum, min(size, size * 0.6)), 1)
    if low >= size:
        return f"{size:g}px"
    vw = round(size / page_width * 100, 3)
    return f"clamp({low:g}px,{vw:g}vw,{size:g}px)"


def fit_font(chars: int, width: float, height: float, line_height: float, max_size: float) -> float:
    size = min(max_size, height / line_height)
    while size > 10:
        lines = max(1, math.ceil(chars * 0.52 * size / max(width, 1)))
        if lines * size * line_height <= height * 1.12:
            return size
        size -= 0.5
    return 10.0


def filler(words: list[str], chars: int) -> str:
    out: list[str] = []
    length, i = 0, 0
    while length < chars and i < 400:
        word = words[i % len(words)]
        out.append(word)
        length += len(word) + 1
        i += 1
    text = " ".join(out) or words[0]
    return text[0].upper() + text[1:]


# ======================================================================================
# Renderer
# ======================================================================================


class Renderer:
    def __init__(self, image: Image.Image, width: int, height: int, embed_images: bool, image_budget_kb: int) -> None:
        self.sampler = Sampler(image)
        self.width, self.height = width, height
        self.embed_images = embed_images
        self.image_budget = image_budget_kb * 1024
        self.rules: list[tuple[str, dict[str, str]]] = []
        self.counter = 0
        self.embedded = 0
        self.rendered = 0
        page = Box(0, 0, width, height)
        self.page_bg = self.sampler.background(page)
        self.page_fg = self.sampler.foreground(page, self.page_bg)

    # -- css ---------------------------------------------------------------------------

    def cls(self, props: dict[str, str]) -> str:
        self.counter += 1
        name = f"fs-{self.counter}"
        self.rules.append((name, {k: v for k, v in props.items() if v is not None}))
        return name

    def css(self) -> str:
        base = BASE_CSS % {
            "page_bg": hex_color(self.page_bg),
            "page_fg": hex_color(self.page_fg),
            "width": self.width,
            "height": self.height,
        }
        rules = "\n".join(f".{name}{{{';'.join(f'{k}:{v}' for k, v in props.items())}}}" for name, props in self.rules if props)
        return base + rules + "\n"

    # -- placement ---------------------------------------------------------------------

    def place_children(self, mode: str, children: list[Node], region: Box) -> list[dict[str, str]]:
        placements: list[dict[str, str]] = []
        rw = max(region.w, 1.0)
        if mode == "stack":
            prev = region.y
            for child in children:
                placements.append({
                    "margin-top": px(max(0.0, child.y - prev)),
                    "margin-left": pct(max(0.0, child.x - region.x) / rw),
                    "width": pct(child.w / rw),
                })
                prev = max(prev, child.y2)
        elif mode == "row":
            prev = region.x
            for child in children:
                placements.append({
                    "margin-left": pct(max(0.0, child.x - prev) / rw),
                    "margin-top": px(max(0.0, child.y - region.y)),
                    "width": pct(child.w / rw),
                })
                prev = max(prev, child.x2)
        else:  # abs
            for child in children:
                placements.append({
                    "left": pct((child.x - region.x) / rw),
                    "top": px(child.y - region.y),
                    "width": pct(child.w / rw),
                })
        return placements

    # -- nodes -------------------------------------------------------------------------

    def render_page(self, roots: list[El]) -> H:
        page = H("div", ["fs-page"])
        if roots:
            region = Box(0, 0, self.width, self.height)
            node = layout(list(roots))
            (placement,) = self.place_children("stack", [node], region)
            page.children.append(self.render_node(node, placement, self.page_bg))
        return page

    def render_node(self, node: Node, placement: dict[str, str], parent_bg: RGB) -> H:
        if isinstance(node, El):
            return self.render_element(node, placement, parent_bg)
        classes = {"stack": ["fs-stack"], "row": ["fs-row"], "abs": ["fs-abs"]}[node.mode]
        props = dict(placement)
        if node.mode == "abs":
            props["height"] = px(node.h)
        if node.mode == "row" and any(item.w >= node.w * 0.25 and item.w >= 160 for item in node.items):
            classes.append("fs-wrap")
        out = H("div", classes + [self.cls(props)])
        for child, child_place in zip(node.items, self.place_children(node.mode, node.items, node)):
            if node.mode == "abs":
                child_place["height"] = px(child.h)
            out.children.append(self.render_node(child, child_place, parent_bg))
        return out

    def render_element(self, el: El, placement: dict[str, str], parent_bg: RGB) -> H:
        self.rendered += 1
        renderer = getattr(self, f"_render_{el.kind}", None) or self._render_block
        if el.kind in CONTAINER_KINDS:
            renderer = self._render_container
        return renderer(el, dict(placement), parent_bg)

    # -- containers --------------------------------------------------------------------

    def _surface(self, el: El, props: dict[str, str], parent_bg: RGB, default_radius: float = 0) -> RGB:
        """Background, border and radius for boxed elements. Returns the effective background."""
        bg = self.sampler.background(el)
        if distance(bg, parent_bg) > 10:
            props["background"] = hex_color(bg)
        edge = self.sampler.edge_color(el)
        if edge and distance(edge, bg) > 24 and distance(edge, parent_bg) > 12:
            props["border"] = f"1px solid {hex_color(edge)}"
        radius = self.sampler.corner_radius(el, bg) if distance(bg, parent_bg) > 10 or "border" in props else default_radius
        if radius >= min(el.w, el.h) / 2 - 1 and radius > 0:
            props["border-radius"] = "9999px"
        elif radius >= 1.5:
            props["border-radius"] = px(round(radius))
        return bg if "background" in props else parent_bg

    def _render_container(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        tag = {"nav": "nav", "aside": "aside", "footer": "footer"}.get(el.kind, "div")
        if tag == "div" and el.w >= self.width * 0.9 and el.h >= 160:
            tag = "section"
        props["min-height"] = px(el.h)
        bg = self._surface(el, props, parent_bg)
        if "background" in props or "border" in props:
            fg = self.sampler.foreground(el, bg)
            if distance(fg, self.page_fg) > 30:
                props["color"] = hex_color(fg)
        out = H(tag, ["fs-box"])
        if el.kind == "nav":
            out.attrs["aria-label"] = "Main"
        if el.children:
            node = layout(list(el.children))
            (child_place,) = self.place_children("stack", [node], el)
            out.children.append(self.render_node(node, child_place, bg))
        elif el.text:
            out.children.append(H("p", ["fs-text"], text=el.text))
        out.classes.append(self.cls(props))
        return out

    def _render_block(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        props["min-height"] = px(el.h)
        bg = self._surface(el, props, parent_bg)
        out = H("div", ["fs-box"], {"data-type": el.raw_type})
        if el.children:
            node = layout(list(el.children))
            (child_place,) = self.place_children("stack", [node], el)
            out.children.append(self.render_node(node, child_place, bg))
        elif el.text:
            props["color"] = hex_color(self.sampler.foreground(el, bg))
            props["justify-content"] = "center"
            out.children.append(H("span", text=el.text))
        out.classes.append(self.cls(props))
        return out

    # -- text --------------------------------------------------------------------------

    def _align(self, el: El, props: dict[str, str]) -> None:
        region: Box = el.parent if el.parent is not None else Box(0, 0, self.width, self.height)
        if el.w < region.w * 0.9 and abs(el.cx - region.cx) < region.w * 0.02:
            props["text-align"] = "center"

    def _text_color(self, el: El, parent_bg: RGB) -> RGB:
        return self.sampler.foreground(el, parent_bg)

    def _render_heading(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        line_height = 1.2
        text = el.text
        if not text:
            lines = max(1, round(el.h / (52 * line_height))) if el.h > 90 else 1
            size = min(64.0, el.h / (lines * line_height))
            text = filler(HEADING_WORDS, int(el.w / (size * 0.52) * lines * 0.85))
        size = fit_font(len(text), el.w, el.h, line_height, 72)
        level = "h1" if size >= 30 else "h2" if size >= 22 else "h3"
        props.update({
            "font-size": fluid_font(size, self.width, 16),
            "line-height": str(line_height),
            "font-weight": "700",
            "letter-spacing": "-0.02em" if size >= 28 else None,
            "color": hex_color(self._text_color(el, parent_bg)),
            "min-height": px(el.h),
        })
        self._align(el, props)
        return H(level, ["fs-text", self.cls(props)], text=text)

    def _render_text(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        line_height = 1.45
        text = el.text
        if not text:
            size = min(18.0, max(12.0, el.h / line_height)) if el.h < 40 else 16.0
            lines = max(1, round(el.h / (size * line_height)))
            text = filler(TEXT_WORDS, int(el.w / (size * 0.52) * lines * 0.85))
        size = fit_font(len(text), el.w, el.h, line_height, 24)
        props.update({
            "font-size": fluid_font(size, self.width),
            "line-height": str(line_height),
            "color": hex_color(self._text_color(el, parent_bg)),
            "min-height": px(el.h),
        })
        self._align(el, props)
        return H("p", ["fs-text", self.cls(props)], text=text)

    def _render_link(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        size = min(20.0, max(11.0, el.h * 0.5))
        props.update({
            "font-size": fluid_font(size, self.width),
            "color": hex_color(self._text_color(el, parent_bg)),
            "min-height": px(el.h),
        })
        if el.text:
            return H("a", ["fs-link", self.cls(props)], {"href": "#"}, text=el.text)
        count = max(1, min(len(LINK_WORDS), round(el.w / (size * 7.5))))
        if count == 1:
            return H("a", ["fs-link", self.cls(props)], {"href": "#"}, text="Learn more")
        props["justify-content"] = "space-between"
        return H(
            "div",
            ["fs-link", self.cls(props)],
            children=[H("a", attrs={"href": "#"}, text=word) for word in LINK_WORDS[:count]],
        )

    def _render_badge(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        bg = self._surface(el, props, parent_bg, default_radius=el.h / 2)
        props.setdefault("border-radius", "9999px")
        props.update({
            "font-size": fluid_font(min(14.0, max(10.0, el.h * 0.48)), self.width, 10),
            "color": hex_color(self.sampler.foreground(el, bg)),
            "min-height": px(el.h),
        })
        return H("span", ["fs-badge", self.cls(props)], text=el.text or "New")

    # -- controls ----------------------------------------------------------------------

    def _render_button(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        text = el.text or ("Get started" if el.w > el.h * 3.2 else "Go" if el.w > el.h * 1.4 else "+")
        bg = self._surface(el, props, parent_bg, default_radius=8)
        if "background" not in props and "border" not in props:
            props["background"] = "transparent"
        size = min(18.0, max(11.0, el.h * 0.36), el.w / (len(text) * 0.6 + 1.6))
        props.update({
            "font-size": fluid_font(max(size, 11.0), self.width),
            "color": hex_color(self.sampler.foreground(el, bg)),
            "min-height": px(el.h),
        })
        return H("button", ["fs-btn", self.cls(props)], {"type": "button"}, text=text)

    def _render_input(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        bg = self._surface(el, props, parent_bg, default_radius=8)
        if "border" not in props:
            props["border"] = f"1px solid {hex_color(shade(bg, -0.18) if luminance(bg) > 0.3 else shade(bg, 0.25))}"
        if "background" not in props:
            props["background"] = hex_color(bg)
        props.update({
            "font-size": fluid_font(min(18.0, max(12.0, el.h * 0.36)), self.width, 12),
            "color": hex_color(self.sampler.foreground(el, bg)),
            "height": px(el.h),
        })
        raw = el.raw_type.lower()
        placeholder = el.text or ("Search…" if "search" in raw or el.w < 220 else "Enter your email")
        if any(k in raw for k in ("textarea", "text_area")) or el.h > 90:
            return H("textarea", ["fs-input", self.cls(props)], {"placeholder": placeholder, "aria-label": placeholder}, text="")
        return H("input", ["fs-input", self.cls(props)], {"type": "text", "placeholder": placeholder, "aria-label": placeholder})

    def _render_checkbox(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        raw = el.raw_type.lower()
        kind = "radio" if "radio" in raw else "checkbox"
        side = min(el.w, el.h)
        accent = self.sampler.foreground(el, parent_bg)
        props.update({"width": px(side), "height": px(side), "accent-color": hex_color(accent)})
        attrs = {"type": kind, "aria-label": el.text or kind}
        if "switch" in raw or "toggle" in raw:
            attrs["role"] = "switch"
        return H("input", ["fs-check", self.cls(props)], attrs)

    # -- media -------------------------------------------------------------------------

    def _embed(self, el: El, max_side: int, fmt: str) -> str | None:
        if not self.embed_images or self.image_budget <= 0:
            return None
        uri = self.sampler.crop_data_uri(el, max_side, fmt)
        if uri is None or len(uri) > self.image_budget:
            return None
        self.image_budget -= len(uri)
        self.embedded += 1
        return uri

    def _render_image(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        props["height"] = px(el.h)
        bg = self.sampler.background(el)
        radius = self.sampler.corner_radius(el, bg)
        if radius >= 2 and distance(self.sampler.at(el.x, el.y), parent_bg) < 20:
            props["border-radius"] = "9999px" if radius >= min(el.w, el.h) / 2 - 1 else px(round(radius))
        alt = el.text or el.raw_type.replace("_", " ")
        uri = self._embed(el, 1200, "jpeg")
        if uri:
            return H("img", ["fs-img", self.cls(props)], {"src": uri, "alt": alt, "loading": "lazy"})
        props["background"] = hex_color(bg)
        return H("div", ["fs-img", self.cls(props)], {"role": "img", "aria-label": alt})

    def _render_icon(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        props["height"] = px(el.h)
        props["object-fit"] = "contain"
        uri = self._embed(el, 128, "png")
        alt = el.text or ""
        if uri:
            return H("img", ["fs-img", self.cls(props)], {"src": uri, "alt": alt})
        props.update({"background": hex_color(self.sampler.foreground(el, parent_bg)), "border-radius": "6px"})
        return H("span", ["fs-img", self.cls(props)], {"aria-hidden": "true"})

    def _render_table(self, el: El, props: dict[str, str], parent_bg: RGB) -> H:
        bg = self._surface(el, props, parent_bg)
        fg = self.sampler.foreground(el, bg)
        line = shade(bg, -0.1) if luminance(bg) > 0.3 else shade(bg, 0.12)
        head_bg = shade(bg, -0.04) if luminance(bg) > 0.3 else shade(bg, 0.06)
        props.update({"min-height": px(el.h), "color": hex_color(fg), "overflow": "hidden"})
        cols = max(2, min(len(TABLE_HEADERS), round(el.w / 190)))
        rows = max(1, min(12, round((el.h - 44) / 48)))
        row_cls = self.cls({"border-top": f"1px solid {hex_color(line)}"})
        head_cls = self.cls({"background": hex_color(head_bg)})
        header = H("tr", [head_cls], children=[H("th", attrs={"scope": "col"}, text=h) for h in TABLE_HEADERS[:cols]])
        body_rows = [
            H("tr", [row_cls], children=[H("td", text=TABLE_ROWS[r % len(TABLE_ROWS)][c]) for c in range(cols)])
            for r in range(rows)
        ]
        table = H("table", ["fs-table"], children=[H("thead", children=[header]), H("tbody", children=body_rows)])
        return H("div", ["fs-box", self.cls(props)], children=[table])


# ======================================================================================
# Serialisers
# ======================================================================================


def to_html(node: H, indent: int = 0) -> str:
    pad = "  " * indent
    attrs = dict(node.attrs)
    if node.classes:
        attrs = {"class": " ".join(node.classes), **attrs}
    attr_text = "".join(f' {k}="{html_lib.escape(v, quote=True)}"' for k, v in attrs.items())
    if node.tag in VOID_TAGS:
        return f"{pad}<{node.tag}{attr_text}>"
    if not node.children:
        text = html_lib.escape(node.text or "", quote=False)
        return f"{pad}<{node.tag}{attr_text}>{text}</{node.tag}>"
    inner = "\n".join(to_html(child, indent + 1) for child in node.children)
    return f"{pad}<{node.tag}{attr_text}>\n{inner}\n{pad}</{node.tag}>"


def _js_string(value: str) -> str:
    return json.dumps(value, ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def _jsx_attr(key: str, value: str) -> str:
    name = JSX_ATTRS.get(key, key)
    if any(c in value for c in '"\\{}<>&\n'):
        return f" {name}={{{_js_string(value)}}}"
    return f' {name}="{value}"'


def _jsx_text(text: str) -> str:
    if any(c in text for c in "{}<>&\"'\\`\n") or text != text.strip():
        return "{" + _js_string(text) + "}"
    return text


def to_jsx(node: H, indent: int = 0) -> str:
    pad = "  " * indent
    attrs = dict(node.attrs)
    if node.classes:
        attrs = {"class": " ".join(node.classes), **attrs}
    attr_text = "".join(_jsx_attr(k, v) for k, v in attrs.items())
    if node.tag in VOID_TAGS or (not node.children and not node.text):
        return f"{pad}<{node.tag}{attr_text} />"
    if not node.children:
        return f"{pad}<{node.tag}{attr_text}>{_jsx_text(node.text or '')}</{node.tag}>"
    inner = "\n".join(to_jsx(child, indent + 1) for child in node.children)
    return f"{pad}<{node.tag}{attr_text}>\n{inner}\n{pad}</{node.tag}>"


def _template_literal(value: str) -> str:
    return "`" + value.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${") + "`"


# ======================================================================================
# Public API
# ======================================================================================


@dataclass
class GeneratedCode:
    html: str
    react: str
    css: str
    stats: dict[str, float | int]
    files: dict[str, str] = field(default_factory=dict)
    entry: str = "src/GeneratedPage.jsx"


def _build_files(
    *,
    framework: str,
    language: str,
    styling: str,
    html_doc: str,
    body_html: str,
    jsx: str,
    react_self_contained: str,
    css: str,
) -> tuple[dict[str, str], str]:
    fw = framework.lower().strip()
    lang = "ts" if language.lower().strip() == "ts" else "js"
    style = styling.lower().strip()
    ext = "tsx" if lang == "ts" else "jsx"
    style_ext = "scss" if style == "scss" else "css"

    if fw == "html":
        files: dict[str, str] = {
            "index.html": html_doc,
            f"styles.{style_ext}": css,
        }
        return files, "index.html"

    if fw == "vue":
        script_tag = '<script setup lang="ts">\n// Generated by FrameShift from a screenshot.\n</script>\n\n' if lang == "ts" else "<script setup>\n// Generated by FrameShift from a screenshot.\n</script>\n\n"
        style_tag = '<style lang="scss" scoped>' if style == "scss" else "<style scoped>"
        vue_code = f"{script_tag}<template>\n{body_html}\n</template>\n\n{style_tag}\n{css}</style>\n"
        return {"src/GeneratedPage.vue": vue_code, "index.html": html_doc}, "src/GeneratedPage.vue"

    if fw == "angular":
        template_lit = _template_literal("\n" + body_html + "\n")
        styles_lit = _template_literal("\n" + css)
        ng_code = (
            "import { Component } from '@angular/core';\n\n"
            "@Component({\n"
            "  selector: 'app-generated-page',\n"
            "  standalone: true,\n"
            f"  template: {template_lit},\n"
            f"  styles: [{styles_lit}],\n"
            "})\n"
            "export class GeneratedPageComponent {}\n"
        )
        return {"src/generated-page.component.ts": ng_code, "index.html": html_doc}, "src/generated-page.component.ts"

    # React or Next.js
    is_next = fw == "next"
    entry = f"app/page.{ext}" if is_next else f"src/GeneratedPage.{ext}"
    style_path = f"app/styles.{style_ext}" if is_next else f"src/styles.{style_ext}"
    directive = "'use client';\n\n" if is_next else ""
    ts_import = "import type { JSX } from 'react';\n" if lang == "ts" else ""
    ret_type = ": JSX.Element" if lang == "ts" else ""

    if style == "styled":
        comp = (
            f"{directive}{ts_import}import {{ createGlobalStyle }} from 'styled-components';\n\n"
            f"const GlobalStyle = createGlobalStyle{_template_literal(css)};\n\n"
            f"export default function GeneratedPage(){ret_type} {{\n"
            "  return (\n"
            "    <>\n"
            "      <GlobalStyle />\n"
            f"{jsx}\n"
            "    </>\n"
            "  );\n"
            "}\n"
        )
        return {entry: comp, "index.html": html_doc}, entry

    if style in {"css", "scss"}:
        comp = (
            f"{directive}{ts_import}import './styles.{style_ext}';\n\n"
            f"export default function GeneratedPage(){ret_type} {{\n"
            "  return (\n"
            f"{jsx}\n"
            "  );\n"
            "}\n"
        )
        return {entry: comp, style_path: css, "index.html": html_doc}, entry

    # tailwind / self-contained fallback
    comp = (
        f"{directive}{ts_import}// Generated by FrameShift from a screenshot.\n"
        f"const css = {_template_literal(css)};\n\n"
        f"export default function GeneratedPage(){ret_type} {{\n"
        "  return (\n"
        "    <>\n"
        "      <style>{css}</style>\n"
        f"{jsx}\n"
        "    </>\n"
        "  );\n"
        "}\n"
    ) if (lang == "ts" or is_next) else react_self_contained
    return {entry: comp, "index.html": html_doc}, entry


def generate_code(
    image: Image.Image,
    elements: list[dict],
    *,
    title: str = "Generated page",
    framework: str = "react",
    language: str = "ts",
    styling: str = "css",
    embed_images: bool = True,
    image_budget_kb: int = 2500,
) -> GeneratedCode:
    """`elements` are dicts with type/x/y/w/h/text/confidence in the image's pixel space."""
    started = time.perf_counter()
    width, height = image.size
    els: list[El] = []
    for index, item in enumerate(elements):
        x1 = max(0.0, min(float(item["x"]), width))
        y1 = max(0.0, min(float(item["y"]), height))
        x2 = max(0.0, min(float(item["x"]) + float(item["w"]), width))
        y2 = max(0.0, min(float(item["y"]) + float(item["h"]), height))
        if x2 - x1 < 2 or y2 - y1 < 2:
            continue
        els.append(El(
            x1, y1, x2 - x1, y2 - y1,
            id=index,
            kind=normalize_kind(str(item["type"])),
            raw_type=str(item["type"]),
            text=str(item.get("text") or "").strip(),
            confidence=float(item.get("confidence", 1.0)),
        ))

    roots = build_tree(els)
    renderer = Renderer(image, width, height, embed_images, image_budget_kb)
    page = renderer.render_page(roots)
    css = renderer.css()
    body = to_html(page, 2)

    html_doc = (
        "<!doctype html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '  <meta charset="utf-8">\n'
        '  <meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f"  <title>{html_lib.escape(title)}</title>\n"
        f"  <style>\n{css}  </style>\n"
        "</head>\n"
        "<body>\n"
        f"{body}\n"
        "</body>\n"
        "</html>\n"
    )

    jsx = to_jsx(page, 3)
    react = (
        "// Generated by FrameShift from a screenshot. Self-contained: no CSS framework required.\n"
        f"const css = {_template_literal(css)};\n\n"
        "export default function GeneratedPage() {\n"
        "  return (\n"
        "    <>\n"
        "      <style>{css}</style>\n"
        f"{jsx}\n"
        "    </>\n"
        "  );\n"
        "}\n"
    )

    files, entry = _build_files(
        framework=framework,
        language=language,
        styling=styling,
        html_doc=html_doc,
        body_html=to_html(page, 1),
        jsx=jsx,
        react_self_contained=react,
        css=css,
    )

    stats: dict[str, float | int] = {
        "elements": len(elements),
        "rendered": renderer.rendered,
        "skipped": len(elements) - renderer.rendered,
        "images_embedded": renderer.embedded,
        "duration_ms": round((time.perf_counter() - started) * 1000, 1),
    }
    return GeneratedCode(html=html_doc, react=react, css=css, stats=stats, files=files, entry=entry)
