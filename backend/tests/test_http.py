from decimal import Decimal

from src.lib.http import plain


def test_plain_converts_decimals():
    assert plain({"n": Decimal("1"), "x": [Decimal("2")], "f": Decimal("1.5")}) == {
        "n": 1,
        "x": [2],
        "f": 1.5,
    }
