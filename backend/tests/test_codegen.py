from __future__ import annotations

from PIL import Image, ImageDraw

from app.codegen import El, Group, build_tree, generate_code, layout, normalize_kind
from app.ocr import TextLine, assign_text

from .conftest import make_screenshot


def el(kind, x, y, w, h, text=""):
    return El(x, y, w, h, kind=kind, raw_type=kind, text=text)


def test_normalize_kind():
    assert normalize_kind("Navbar") == "nav"
    assert normalize_kind("text-heading") == "heading"
    assert normalize_kind("label") == "badge"
    assert normalize_kind("Radio Button") == "checkbox"
    assert normalize_kind("something_custom") == "block"


def test_tree_nests_children_and_absorbs_text():
    card = el("container", 0, 0, 400, 300)
    button = el("button", 20, 20, 120, 40)
    label = el("text", 30, 30, 80, 20, text="Buy now")
    roots = build_tree([label, button, card])
    assert roots == [card]
    assert card.children == [button]
    assert button.text == "Buy now"


def test_xy_cut_sidebar_layout():
    sidebar = el("aside", 0, 0, 260, 900)
    heading = el("heading", 300, 40, 400, 60)
    c1 = el("container", 300, 140, 250, 120)
    c2 = el("container", 580, 140, 250, 120)
    root = layout([sidebar, heading, c1, c2])
    assert isinstance(root, Group) and root.mode == "row"
    assert root.items[0] is sidebar
    main = root.items[1]
    assert isinstance(main, Group) and main.mode == "stack"
    assert main.items[0] is heading
    cards = main.items[1]
    assert isinstance(cards, Group) and cards.mode == "row" and cards.items == [c1, c2]


def test_overlapping_elements_fall_back_to_absolute():
    a = el("image", 0, 0, 300, 300)
    b = el("badge", 100, 100, 300, 300)
    root = layout([a, b])
    assert isinstance(root, Group) and root.mode == "abs"


def test_generated_code_samples_colours_and_embeds_images():
    img = make_screenshot()
    elements = [
        {"type": "navbar", "x": 0, "y": 0, "w": 1440, "h": 72},
        {"type": "image", "x": 40, "y": 20, "w": 120, "h": 32},
        {"type": "button", "x": 620, "y": 300, "w": 200, "h": 52, "text": "Start"},
        {"type": "card", "x": 120, "y": 440, "w": 380, "h": 260},
    ]
    code = generate_code(img, elements)
    assert "#0f172a" in code.css  # navbar colour sampled from the screenshot
    assert "#10b981" in code.css  # button colour
    assert "border-radius:9999px" in code.css  # pill button detected
    assert "data:image/jpeg;base64," in code.html
    assert code.stats["images_embedded"] == 1
    assert code.css in code.html
    assert "<nav" in code.html and 'aria-label="Main"' in code.html


def test_image_embedding_can_be_disabled():
    code = generate_code(make_screenshot(), [{"type": "image", "x": 40, "y": 20, "w": 120, "h": 32}], embed_images=False)
    assert "data:image" not in code.html
    assert 'role="img"' in code.html


def test_out_of_bounds_and_degenerate_boxes_are_safe():
    img = Image.new("RGB", (200, 100), "white")
    code = generate_code(img, [
        {"type": "button", "x": -50, "y": -20, "w": 120, "h": 60},
        {"type": "text", "x": 190, "y": 90, "w": 500, "h": 500},
        {"type": "text", "x": 10, "y": 10, "w": 0, "h": 0},
    ])
    assert code.stats["rendered"] == 2


def test_react_output_is_valid_looking_jsx():
    code = generate_code(make_screenshot(), [
        {"type": "input", "x": 100, "y": 100, "w": 300, "h": 44},
        {"type": "text", "x": 100, "y": 200, "w": 300, "h": 24, "text": "a `tick` and ${x}"},
    ])
    assert "className=" in code.react and "class=" not in code.react.split("const css")[1].split("export")[1]
    assert "<input" in code.react and "/>" in code.react
    assert '{"a `tick` and ${x}"}' in code.react


def test_ocr_text_assignment():
    elements = [
        {"type": "card", "x": 0, "y": 0, "w": 400, "h": 300, "text": ""},
        {"type": "button", "x": 20, "y": 20, "w": 120, "h": 40, "text": ""},
        {"type": "heading", "x": 20, "y": 100, "w": 300, "h": 40, "text": "Kept"},
    ]
    assign_text(elements, [TextLine("Buy", 30, 30, 60, 50), TextLine("now", 65, 30, 100, 50), TextLine("Ignored", 30, 110, 90, 130)])
    assert elements[1]["text"] == "Buy now"
    assert elements[0]["text"] == ""  # containers are not text-bearing
    assert elements[2]["text"] == "Kept"


def test_handles_tiny_and_huge_pages():
    tiny = Image.new("RGB", (8, 8), "black")
    assert generate_code(tiny, [{"type": "button", "x": 0, "y": 0, "w": 8, "h": 8}]).html
    tall = Image.new("RGB", (390, 4000), "white")
    ImageDraw.Draw(tall).rectangle((0, 3000, 389, 3100), fill="red")
    code = generate_code(tall, [{"type": "footer", "x": 0, "y": 3000, "w": 390, "h": 100}])
    assert "<footer" in code.html and "margin-top:3000px" in code.css
