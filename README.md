# International Space Station

An interactive 3D model of the International Space Station, in Hebrew and English. Click any module, solar array, robot or docked spacecraft to read about it, replay the assembly from 1998 to 2026, and follow a simulated orbit.

It is a static site with no build step and no accounts. It installs as an app and works offline after the first full load.

## Run it

```
python3 -m http.server 8765
```

Then open http://localhost:8765/.

## Where things are

| File | What it holds |
| --- | --- |
| `data.js` | All module text and station data, as `[English, Hebrew]` pairs |
| `app.js`, `style.css` | Interface |
| `scene.js`, `earth.js`, `vehicles.js` | 3D scene, Earth and orbit, docked spacecraft |
| `station-hd.json`, `station-lite.json` | The station model as glTF, full and light versions |
| `manifest.webmanifest`, `sw.js`, `pwa.js` | Install and offline support |
| `icons/`, `tools/make_icons.py` | App icons and the script that draws them |

## Changing it

- Edits to text and code appear on the next visit after a push.
- After replacing a model or an Earth picture, raise `LARGE_VERSION` in `sw.js`, and update its size in `SIZES` in `app.js`.
- A new code file also needs a line in `CORE` in `sw.js`, or it will be missing offline.
- Keep `id` in `manifest.webmanifest` as it is, so installed copies stay the same app.
- Crew and docked spacecraft are correct as of 21 December 2026 and are updated by hand in `data.js`.
- Turn on the commit check once per clone: `git config core.hooksPath .githooks`.

## Credits

- Station model: NASA IGOAL, from [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), optimised for the web. Docked spacecraft and two roll-out arrays were added.
- Earth: NASA Visible Earth.
- [three.js](https://threejs.org) and meshoptimizer, MIT License. IBM Plex Sans Hebrew, SIL Open Font License.

This is an independent project and is not affiliated with or endorsed by NASA.
