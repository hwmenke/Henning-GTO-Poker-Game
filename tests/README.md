# Poker game tests

They load the code straight from `index.html`. The browser tests need Playwright.

    node tests/solver.test.js [theory|streets|flop]
    node tests/fuzz.test.js [seed]
    node tests/game.test.js [headsup|six|phone|allin|trainer|phonetrainer|lab]

- `theory` checks bluffing and calling rates against a spot with a known exact answer.
- `streets` measures how much a perfect opponent could win against the turn and river solutions.
- `flop` compares flop decisions with a slower solve that keeps every card separate, and with the old heuristic.
- `game` plays the real page in Chromium. Set `SHOTS=<folder>` to save screenshots.
