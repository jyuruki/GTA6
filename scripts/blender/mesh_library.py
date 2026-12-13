"""Share byte ranges across the parts of a Blender collection."""
from base64 import b64decode, b64encode
from copy import deepcopy
from json import dumps
from mesh_stream import unsigned


def ranges(data):
    """Alternate literal runs and exact references to already emitted bytes.

    A tag stores (count - 1) in the high bits, with bit 0 set for copies.
    Copies use a positive distance and never read past their own start.
    Seven bytes cover the length of a tag and a distance in this library.
    """
    code = bytearray()
    offsets = {}
    pos = start = 0
    while pos + 7 <= len(data):
        key = data[pos:pos+7]
        prev = offsets.get(key)
        offsets[key] = pos
        if prev is None or pos - prev < 7:
            pos += 1
            continue
        if pos > start:
            unsigned(code, (pos - start - 1) * 2)
            code.extend(data[start:pos])
        start = pos
        distance = pos - prev
        until = min(len(data), pos + distance)
        pos += 7
        while pos < until and data[pos] == data[pos-distance]:
            pos += 1
        unsigned(code, (pos - start - 1) * 2 + 1)
        unsigned(code, distance)
        start = pos
    if start < len(data):
        unsigned(code, (len(data) - start - 1) * 2)
        code.extend(data[start:])
    return code


def library(source):
    table = deepcopy(source)
    raw = bytearray()
    for model in table.values():
        for part in model['parts']:
            encoded = part[3]
            edges = encoded.startswith('!')
            raw.extend(b64decode(encoded[1:] if edges else encoded, validate=True))
            part[3] = len(raw) * 2 + int(edges)
    code = b64encode(ranges(bytes(raw))).decode('ascii')
    index = dumps(table, separators=(',', ':'))
    return ("import {meshLibrary} from './studio-mesh.js';\n"
            f"export default meshLibrary({index},\n'{code}');\n")

def module(data, share=None):
    """Prefer independent parts when sharing would save very little."""
    if share is True:
        return library(data)
    ordinary = 'export default ' + dumps(data, separators=(',', ':')) + ';\n'
    if share is False or len(ordinary) < 4096:
        return ordinary
    from zlib import compress
    packed = library(data)
    if len(packed) >= len(ordinary):
        return ordinary
    size = len(compress(ordinary.encode(), 9))
    saving = size - len(compress(packed.encode(), 9))
    return packed if saving > max(1000, size * .04) else ordinary
