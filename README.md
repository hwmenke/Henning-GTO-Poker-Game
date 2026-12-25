# Henning-GTO-Poker-Game
GTO based Poker simulator

Open `index.html` in a browser. It is one file with nothing to install.

- **Play** against AI opponents of different skill, with 2 to 6 players
- **See every decision graded**, including your bet size, with what each option is worth and how they would answer it
- **Train** one decision at a time. It remembers your weak spots and works on those first
- **Scenario Lab**: build any spot and solve it

## How accurate is it?

- **Two players, after the flop:** solved in your browser with a limited set of bet sizes. River solutions are within about 0.3% of the pot of perfect play and turn solutions about 2% in the test spots. The flop shares strategies between similar hands on later streets; its decisions gave up about 0.5 to 0.7% of the pot against a more detailed solve.
- **Before the flop:** graded against hand-written reference charts, not solver output.
- **Three or more players after the flop:** estimates, not solved.

Tests are in `tests/`. For training and entertainment only.
