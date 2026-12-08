# Duplicate Scrabble (hosted version)

Zero dependencies. Needs Node 18 or newer.

## Run on your own computer (test)
    MOD_PIN=yourpin node server.js
Open http://localhost:3000 (Windows PowerShell: `$env:MOD_PIN="yourpin"; node server.js`).

## Deploy on Render (free)
1. Put these 9 files in a new GitHub repository: server.js, index.html, package.json and the six words-1.txt to words-6.txt files.
2. On render.com: New > Web Service > connect that repository.
3. Runtime: Node. Build command: leave empty (or `echo ok`). Start command: `node server.js`. Plan: Free.
4. Under Environment, add variable MOD_PIN with a PIN only you know.
5. Deploy. Render gives you a link like https://your-game.onrender.com. That is the link participants use.

Notes
- Free Render services sleep when idle; open the link a few minutes before the game to wake it.
- Game state is kept in memory (and in state.json). A redeploy or restart on free hosting can lose the game.
- The moderator uses the same link, taps "I'm the moderator" and enters the PIN. Share this screen on Zoom.
