# Collatz Lab

[Open the tester](https://kingdomovuigeil.github.io/collatz-lab/)

Pick a bit length and start testing. The browser chooses random positive integers, follows each sequence with exact BigInt arithmetic, and shows the starting numbers in red. Stop and resume to keep the current log.

A repeated value before reaching 1 proves a cycle. The tester stops and displays the starting number, repeated value, and cycle length in gold. An input still unresolved after 100,000 steps is logged as unresolved and the search continues.

GitHub Pages serves the static files. Computation and session history stay in the browser tab. To run the site locally, serve this directory with a static HTTP server. To check the math with Node.js 22.7 or later, run `node --test tests/collatz.test.mjs`.
