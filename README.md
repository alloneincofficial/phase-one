# Phase ONE

Phase ONE is a free, open-source browser tool for reviewing sprint videos and recording time splits. It is an independent project and is not affiliated with or a reproduction of any other app.

## Features

- Open a video from your device and review it in the browser.
- Mark start, split, and finish times from the current playhead.
- Add optional distances to markers to calculate average speed between consecutive markers.
- Export marker times, splits, distances, and speeds to CSV.
- Keep marker data in browser local storage. Video files are not uploaded or persisted.
- Use it without an account, backend, or package installation.

## Run locally

Open `index.html` in a modern browser. If your browser restricts local video playback from file URLs, start a static server in this folder, for example:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## License

MIT. See [LICENSE](LICENSE).
