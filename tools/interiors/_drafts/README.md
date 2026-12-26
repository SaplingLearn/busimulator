# Unfinished insides, not used by the generator

Three groups were being built when the work was stopped on 2026-12-22. These files compile, but nothing here has been built, tested
or looked at. `tools/make_interiors.py` does not read this folder.

| File | Move it to | What is in it | What is missing |
|---|---|---|---|
| `_auto/parts.py`, `_auto/__init__.py` | `tools/interiors/_auto/` | furniture and machines for showrooms, workshops, studios, offices | `_auto/base.py`, the buildings, and `tools/interiors/auto.py` that lists them |
| `_flats_kit.py` | `tools/interiors/` | desks in rows, bicycles and racks, lanterns, a pool table, a noodle counter | `tools/interiors/flats_shops.py`, all 12 buildings |
| `_generic_kit.py`, `generic.py` | `tools/interiors/` | boats and racks, a nursery room, a chapel's fittings; helpers and the first functions | most of the 15 buildings |

The imports are written for the places in the second column. Which buildings belong to each group: `docs/interiors-state.md`.
