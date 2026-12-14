"""Writes e2e/fixtures/test-staves.pdf for the NOT-10 tests.

Four letter-size pages of blank five-line staves with a plain title, written
for the tests (no music from any published score). Like a Finale export, the
file is copy-protected: encrypted with an owner password and an empty user
password, printing allowed, copying not. pdf.js must still draw it.

Its title uses Helvetica without embedding it, so drawing it needs pdf.js's
standard fonts.

Run: python3 e2e/fixtures/make-pdf-fixture.py   (needs pypdf)
"""

from pathlib import Path

from pypdf import PdfWriter
from pypdf.constants import UserAccessPermissions
from pypdf.generic import (
    ContentStream,
    DecodedStreamObject,
    DictionaryObject,
    NameObject,
)

PAGES = 4
WIDTH, HEIGHT = 612, 792
STAVES = 10
LINE_GAP = 7
here = Path(__file__).parent


def page_content(n: int) -> bytes:
    ops = [f"BT /F1 18 Tf 72 740 Td (Test staves, page {n} of {PAGES}) Tj ET", "0.8 w"]
    for s in range(STAVES):
        top = 700 - s * 64
        for line in range(5):
            y = top - line * LINE_GAP
            ops.append(f"54 {y} m 558 {y} l S")
        # Bar lines: four bars per staff.
        for x in (54, 180, 306, 432, 558):
            ops.append(f"{x} {top} m {x} {top - 4 * LINE_GAP} l S")
    return "\n".join(ops).encode()


writer = PdfWriter()
font = DictionaryObject(
    {
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    }
)
font_ref = writer._add_object(font)
for n in range(1, PAGES + 1):
    page = writer.add_blank_page(WIDTH, HEIGHT)
    stream = DecodedStreamObject()
    stream.set_data(page_content(n))
    page[NameObject("/Contents")] = writer._add_object(stream)
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font_ref})}
    )

writer.add_metadata({"/Title": "Test staves", "/Creator": "make-pdf-fixture.py"})
# Print allowed, copy and modify not: the kind of protection Finale exports carry.
writer.encrypt(
    user_password="",
    owner_password="practice-brain-test-owner",
    algorithm="RC4-128",
    permissions_flag=UserAccessPermissions.PRINT | UserAccessPermissions.PRINT_TO_REPRESENTATION,
)
out = here / "test-staves.pdf"
with out.open("wb") as f:
    writer.write(f)
print(f"{out.name}: {PAGES} pages, {out.stat().st_size} bytes")
