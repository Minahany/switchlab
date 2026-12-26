# SWITCHLAB

A task-switching experiment that runs in the browser, with an AI layer inside the experiment. You respond to a stimulus that varies in shape and colour, following a cue that says which dimension to answer. The page computes your switch cost with a 95% bootstrap interval, shows every trial it dropped, and then an AI reads the summary numbers, picks the next block's condition, commits to a prediction before that block runs, and is scored against two baselines that use no AI.

Plain HTML, CSS and JavaScript. No framework, no build step, no CDN. Static hosting.

## Pages

| Route | Screen |
| --- | --- |
| `#/` | Home: the finding, one real trial you can run, three facts, one figure |
| `#/start` | Protocol: the key mapping in force, the honesty block |
| `#/run` | Apparatus: practice, three baseline blocks, breaks, the AI's block |
| `#/result` | Your switch cost, its interval, the accounting table, exports |
| `#/ai` | What the AI read, what it committed to, whether it was right |
| `#/why` | Why it matters |
| `#/method` | The paradigm, the exclusion rules, the confounds, the AI prompt, citations |
| `#/about` | What this is and what it is not |
| `#/sample` | A badged sample session (illustrative data, not a participant) |
| `#/results` | The run log: every complete run, computed from `evidence/runs.json` |

## How the measurement works

- Cue on every trial; a trial is a switch trial if its rule differs from the previous trial's rule.
- Fixation 500 ms, cue 500 ms, stimulus until response or 2500 ms, blank 350 ms.
- Timings from `performance.now()`; the stimulus onset is recorded on the animation frame that paints it and is logged per trial in the export.
- Key mapping randomised once per session, then fixed.
- Stimulus combinations balanced within each condition, which also balances congruency.
- Exclusions: wrong answers, no answer, under 150 ms, over 2000 ms, first trial of each block, trial after an error. Every count is shown.
- Switch cost = mean switch RT − mean repeat RT; 95% interval by percentile bootstrap, 1000 resamples, computed in the page.

## The AI layer

`worker/worker.js` is the Cloudflare Worker that holds the model key. The page posts the summary payload shown on the AI screen; the Worker calls Workers AI and returns JSON: an interpretation, one of four named conditions, a one-line reason, and a predicted interval. The page validates the shape, clamps the interval to 0–600 ms, rejects diagnosis and ability language, re-asks once, and falls back to a labelled rule-based plan if anything fails.

What is never sent: name, keystrokes, device, timing hardware, raw trials.

## The run log

`evidence/runs.json` holds every complete run of this page that has been done: build, time, type (`human` or `scripted`), the baseline cost with its 95% interval, the condition the AI chose, the interval it predicted, what the chosen block measured, and the three errors. The `#/results` page computes its table and every number above it from that file in the browser, so nothing on that page is typed into the code. A run is added by appending a row with its type; the page states how many rows are human and how many are scripted. At the time of writing the file holds six scripted runs and zero human runs.

## What it is not

Behavioural data, not brain imaging. Not a diagnosis. One session is noisy. No population norms have been collected. No human participants have been run yet: the run log says so on its face. This is a demo of a method, not a product.

## Credits

Designed and developed by Mina Hany, founder and developer, with help from AI tools. Built for the NeuroAI Hackathon.

## License

MIT. See [LICENSE](LICENSE).
