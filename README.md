# <img src="public/king.png" height="42" alt=""> Chaturanga.in

Play against Stockfish, invite a friend to a private board, or practice tactics against the clock. No account required.

**[Play Chaturanga.in](https://chaturanga-in.vercel.app/)** · [Run locally](#run-locally) · [Deploy on Vercel](#deploy-on-vercel)

[![Game Review showing the bishop sacrifice Bxf7+ and Stockfish’s forced mate](public/game-review.png)](https://chaturanga-in.vercel.app/)

## At the board

- **Play the computer.** Choose White, Black or a random side and one of three difficulty levels. Stockfish 19 runs in your browser.
- **Set a clock.** Choose 3+2, 5+3, 10+5, 15+10, Unlimited or Custom in New Game or Play a Friend. The first number is minutes per player; the second is seconds added after each move. Private clocks start when Black joins. Timed games unlock review after the game ends.
- **Play a friend.** Create a single-use invite and send it to your opponent. Keep the original tab to resume after a refresh. Games expire after six hours of inactivity.
- **Review a game.** Compare your moves with the engine’s suggested line. Select a move or use **←** and **→** to step through the game. Move grades are estimates.
- **Explore the evaluation graph.** Click or drag anywhere on the timeline to revisit a position. White above the midpoint means White has the advantage. Colored dots match the move grades. The bar beside the board follows the selected position and flips with the board.
- **Train with Puzzle Rush.** Pick 10, 15 or 30 minutes. Solve a mix of one-, two- and three-move tactics from a pool of 2,325 puzzles. Opponent replies are automatic.

Wrong moves stay on the board. **Retry** restarts the puzzle without revealing the answer; **Show solution** displays the line. Only first-try solves score, and your daily best is saved in this browser.

Click two squares or drag a piece to move. Open **Settings → Board theme** to choose from nine palettes. Your choice is saved in this browser and applies to games, reviews and puzzles. The speaker button controls move, capture, castling, check and checkmate sounds.

## Run locally

Use Node.js 22.12+ and npm.

```sh
git clone https://github.com/surragence/Chaturanga.in.git
cd Chaturanga.in
npm ci
npm run dev
```

Open the local URL printed by Vite. For a production build, run `npm run build` followed by `npm start` and visit `http://127.0.0.1:4173`. Local multiplayer rooms live in memory and reset when the server stops.

## Deploy on Vercel

Import the repository with the Vite preset. Connect a **private Vercel Blob store** to the project, then deploy. The `/api/room` function uses the store to share game state across requests. Keep storage credentials server-side.

For a different public domain, update the canonical and sharing URLs in `index.html`, `public/robots.txt` and `public/sitemap.xml`.

## Credits

- [Stockfish.js](https://github.com/nmrugg/stockfish.js) — browser chess engine, GPLv3.
- [chess.js](https://github.com/jhlywa/chess.js) — move validation and game rules.
- [Lichess puzzle database](https://database.lichess.org/#puzzles) — tactics and ratings, CC0.
- [cm-chessboard](https://github.com/shaack/cm-chessboard), [Lucide](https://lucide.dev/) and [Nunito Sans](https://fonts.google.com/specimen/Nunito+Sans) — pieces, icons and typography.
