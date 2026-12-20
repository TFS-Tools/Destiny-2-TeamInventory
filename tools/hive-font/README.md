# Hive Runes font

`Dev/fonts/hive_runes.ttf` (30 runes) is built from two slides of the community
"Hive Language Project" by Certainpersonio
(https://www.slideshare.net/slideshow/hive-language-project-101722340/101722340),
in `slides/`:

- `Hive-language-project-4-2048.webp`: all runes, no labels. The shapes come from here.
- `Hive-language-project-6-2048.webp`: the same runes at the same places, with their
  letter names. These names give the character map.

Steps:

1. `pip install fonttools potracer numpy pillow`
2. `python crop.py` cuts out each rune from slide 4 (only black pixels) into `work/`.
3. `python build.py` traces the runes (potrace) and writes `Dev/fonts/hive_runes.ttf`.
4. Delete `work/`.

Character map: runes A-R and S-Y on the capital letters, the linear runes on 1-5.
