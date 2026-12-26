# Elavamavale

A village builder with a touch of light horror. Build by day, keep your people safe by night, and last ten nights or break all four barrows.

## Play

**[Play it in your browser](https://rhender23.github.io/elavamavale/)**

Or download `elavamavale.html` and open it in a browser that supports WebGL 2. It is one file and works offline, on phones and computers. The game saves itself in the browser.

## Change it

The game is plain JavaScript in `src/`, with no libraries or image files. After an edit, run `./build.sh` to put everything back into `elavamavale.html`. The build needs Node, which it uses to check the code.

## Test

Most tests use [Playwright](https://playwright.dev). Install it with `npm install playwright`, then run one, for example `node test/t_logic.js`. `node test/play.js quests 1` plays a whole game by tapping the screen.
