# Shoal

A living ocean sculpture in the browser. A school of 9,600 fish forms a humpback whale, a giant manta ray or a Pacific sea nettle. Drag to orbit, scroll to dive, and tap the water to scatter the school.

**Live:** https://shoal.jitesh.app

Built with [Three.js](https://threejs.org), with a plain canvas fallback when WebGL is not available.

## Run it

```bash
npm install
npm run build
```

The build writes one self-contained file, `Shoal.html` (code, styles, fonts and icon inlined), which opens offline in any modern browser. It also writes `dist/index.html`, the same page, for hosting.

## Controls

- Drag or arrow keys: orbit
- Scroll or + / -: dive in and out
- Tap the water or Space: send a pulse through the school
- 1, 2, 3: whale, manta, sea nettle
- M: sound · P: pause · F: fullscreen

## Layout

- `src/forms.js`: the three formations and where each fish sits
- `src/ocean.js`, `src/shaders.js`: the WebGL scene
- `src/canvas.js`: the canvas fallback, logo and thumbnails
- `src/sound.js`: the optional underwater sound
- `src/app.js`: input, camera and the render loop
- `build.mjs`: bundles everything into one HTML file

## Credits and licence

Code: MIT, see `LICENSE`. Three.js is MIT. Fonts: Instrument Serif and DM Sans, both under the SIL Open Font License (texts in `assets/`).

Made by [Jitesh K Prasad](https://jiteshkprasad.com). More experiments at [jitesh.app](https://jitesh.app).
