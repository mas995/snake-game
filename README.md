# Snake (HTML5 Canvas)

A classic Snake game implemented with HTML, CSS, and vanilla JavaScript.

## How to Run

-   Option 1: Open directly

    -   Double-click `index.html` to open in your browser.

-   Option 2: Serve locally (recommended)

```bash
# From this folder
python3 -m http.server 5173
# Then visit http://localhost:5173
```

## Controls

-   Movement: Arrow Keys or WASD
-   Pause / Resume: `P`
-   Restart: `Space`
-   Toggle Obstacles: `O`

## Gameplay Settings

-   Pattern: Choose from None, Random, Border Box, Cross, Maze Grid.
-   Difficulty: 1–10. Increases snake speed; for Random pattern it also increases obstacle count.

## Notes

-   The game renders on a square grid with smooth scaling for HiDPI/retina displays.
-   Speed increases slightly as you eat more food.
-   Walls are wrap-around (exiting one side re-enters from the opposite side).

## Files

-   index.html — page markup linking assets
-   styles.css — all styles (no inline <style>)
-   game.js — all game logic (no inline <script>)
