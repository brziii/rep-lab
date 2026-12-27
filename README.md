# Rep Lab

A workout tracker with a 3D body that shows you every lift.

- 680 exercises in 3D, with the muscles they work and the common mistakes
- Log sets, weight and reps, with a rest timer and plate math
- An editable plan, sets per muscle, strength charts and history
- Works offline for exercises you've already opened

No build step and no server. It's plain HTML, CSS and JavaScript. Your log stays in your browser. Use Settings to save a backup or move it to another device.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits

The 3D bodies, movements and player come from [TalktoFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises) by Mustafa Cihat Aykaş (MIT). The gym machines come from [gym3d](https://github.com/devteamdrew/gym3d) by devteamdrew (MIT). 3D engine: [three.js](https://threejs.org) (MIT). Full texts are in [licenses.txt](licenses.txt).

Not affiliated with TalktoFit. Not medical advice.
