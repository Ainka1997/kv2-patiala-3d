# KV No. 2 Patiala in 3D

A walk-around 3D model of my school, Kendriya Vidyalaya No. 2, PLW Patiala, built with three.js. It runs in the browser on a laptop or phone.

## How to use it

- **Guided tour** plays the camera tour from the gate to the view from above.
- The other buttons jump to the gate, fountain, porch, entrance hall, prayer ground, basketball court and aerial view.
- Drag to look around. Walk with W A S D or the arrow keys, and hold Shift to go faster. On a phone, hold **Walk**.

## Files

- `index.html`: the page, buttons and walking controls
- `campus.js`: the whole campus, lighting and camera tour, in metres
- `.jpg` files: name boards, murals and wall displays

## Run it on your computer

Browsers block modules opened straight from a folder, so start a small server here:

    python -m http.server 8000

Then open http://localhost:8000. An internet connection is needed, because three.js loads from a CDN.

## How it was made

I supplied reference photos, a satellite screenshot and directions. Claude wrote the code. It is not an exact replica: sizes are estimated, and areas with no photo, such as the back classrooms, are a best guess.

This is a personal project and is not an official page of the school.
