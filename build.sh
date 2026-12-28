#!/bin/bash
cd "$(dirname "$0")"; { cat src/00_head.html; for f in 01_util 02_worldgen 03_defs 04_sim 04b_craft 04c_sites 04d_more 04e_heroes 04f_events 04g_rooms 04h_people 04i_lives 05_models 06_render 07_audio 08_art 08b_faces 09_ui 09b_guide 09c_craft 09d_squads 10_main; do cat src/$f.js; done; printf '</script>\n</body>\n</html>\n'; } > elavamavale.html
sed -n '/^<script>/,/^<\/script>/p' elavamavale.html | sed '1d;$d' > /tmp/chk.js; node --check /tmp/chk.js && wc -c elavamavale.html
