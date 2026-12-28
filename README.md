# Elavamavale

A village builder with a touch of light horror. Build by day, keep your lights burning by night, and survive 10 nights. After that you can keep playing for as long as the village lasts.

## Play

**[Play it in your browser](https://rhender23.github.io/elavamavale/)**

Or download `elavamavale.html` and open it in a browser that supports WebGL 2. It is one file and works offline, on phones and computers. The game saves itself in the browser.

The version is in the bottom right corner of the title screen. This is v14.

## Change it

The game is plain JavaScript in `src/`, with no libraries or image files. After an edit, run `./build.sh` to put everything back into `elavamavale.html`. The build needs Node, which it uses to check the code.

## Test

Most tests use [Playwright](https://playwright.dev). Install it with `npm install playwright`, then run one, for example `node test/t_logic.js`. `node test/play.js quests 1` plays a whole game by tapping the screen.
