# PlayVault Arcade

An unblocked browser games portal built with HTML, CSS, and JavaScript that stores each game as an `<iframe>` entry inside `public/games.json`.

## Adding Games

Edit `public/games.json` (or click **Add Game** in the site header) to add entries in the following format:

```json
[
  {
    "id": "example-game",
    "title": "Example Game",
    "category": "Arcade",
    "controls": "Arrow Keys",
    "description": "Short description of the game.",
    "thumbnail": "",
    "iframe": "<iframe src=\"https://example.com/game\" title=\"Example Game\" allowfullscreen loading=\"lazy\"></iframe>"
  }
]
```

## Development & Build

- `npm install`
- `npm run dev` — starts the local dev server on port 3000
- `npm run build` — builds static files into `dist/`
- `npm start` — serves `dist/index.html` using `server.js`
