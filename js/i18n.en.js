/* English copy. Every string the page shows lives here or in i18n.ar.js. */
window.EN = {
  code: "en",
  skip: "Skip to content",
  nav: { experiment: "Experiment", why: "Why it matters", method: "Method", about: "About", theme: "Theme" },
  foot: {
    note: "A task-switching experiment. Behavioural data, not brain imaging. Not a diagnosis.",
    read: "Read", open: "Open", readme: "README", citations: "Citations",
    credit: "Designed and developed by Mina Hany, founder and developer, with help from AI tools.",
    demo: "A demo of the method, not a product."
  },
  common: {
    start: "Start the experiment", method: "Read the method", back: "Back", next: "Continue",
    again: "Run again", export: "Export", loading: "Working", optional: "Optional", of: "of",
    trial: "Trial", block: "Block", ms: "ms", sec: "s", none: "none", yes: "yes", no: "no",
    illustrative: "Illustrative", demoBadge: "Example session",
    notEnough: "Not enough clean trials to compute a switch cost."
  },
  home: {
    eyebrow: "The task-switching experiment",
    title: "Switching between two tasks costs you about a tenth of a second.",
    lead: "A short experiment in attention. Try it yourself and see what switching costs you.",
    meta: ["~4 min", "No sign-in", "Result computed in your browser"],
    appBar: ["Apparatus", "One trial"],
    appHint: "Press to run one real trial",
    appHintSub: "Fixation, cue, then a shape in a colour at a size. Answer with F or J.",
    appReadout: (ms) => `${ms} ms — that was one trial, not your result.`,
    figCaption: "Fig. 01 / one number, one interval",
    figTitle: "Every number on this site comes with its uncertainty.",
    figSub: "Switch cost, 95% confidence interval",
    facts: [
      ["24", "trials per block, three blocks, then one block the AI chooses."],
      ["95%", "bootstrap interval computed in this page, not in a lab."],
      ["0", "camera, account, or upload of your raw trials."]
    ],
    whyTitle: "Why it matters",
    whyLead: "Task switching is one of the cheapest things to measure about attention, and one of the easiest to fake. We built the measurement first, then put an AI inside it.",
    why: [
      "Multitasking is not parallel work. It is rapid switching, and each switch has a price you do not feel.",
      "Most AI demos describe data after the fact. Here the model commits to a prediction before the next block exists, and gets scored against two baselines that use no AI.",
      "A number without an interval is a claim without a limit. Every figure here carries its own uncertainty, including the ones that flatter us."
    ],
    ctaMethod: "Read how it is measured",
    sample: "Example session — illustrative data, not a real participant"
  },
  start: {
    eyebrow: "Protocol / step 01",
    title: "What you will do.",
    lead: "Three rules, two keys. A cue tells you which rule to follow on each trial: shape, colour or size. Nothing else on screen changes.",
    rulesTitle: "The mapping in force this session",
    rulesNote: "The mapping is randomised once per session and then held fixed, so you learn one rule set, not four. The cards below show the mapping you actually got.",
    shapeTitle: "Shape rule",
    colourTitle: "Colour rule",
    sizeTitle: "Size rule",
    pairSizeSmall: "small", pairSizeLarge: "large",
    pairShapeCircle: "circle", pairShapeSquare: "square", pairColourBlue: "blue", pairColourOrange: "orange",
    accessNote: "Blue and orange stay distinct for the common forms of colour blindness, and the stimulus varies on three dimensions at once, so no single rule depends on one channel alone. Size is drawn at 72 px and 128 px inside a fixed layout box, so nothing on the screen moves when it changes.",
    practiceNote: "10 practice trials with feedback, then three blocks of 24 without feedback. You can skip practice.",
    honestyTitle: "Before you start",
    honesty: [
      ["Behavioural data.", "This measures reaction time in your browser. It is not brain imaging and says nothing about your brain's structure or activity."],
      ["Not a diagnosis.", "It cannot tell you whether you have ADHD, a disorder, or a level of intelligence. It is one measurement of one task."],
      ["One session is noisy.", "Reaction times vary with sleep, device and how seriously you take the task. The interval shows how noisy this session is."],
      ["No population norms.", "We have not collected norms, so we cannot tell you whether your number is high or low for anyone else."],
      ["What leaves your browser.", "Only the summary numbers shown on the AI screen, when the AI runs. Not your name, not your keystrokes, not your device."]
    ],
    begin: "Begin practice",
    skipPractice: "Skip practice, go to block 1",
    exit: "Exit experiment"
  },
  run: {
    practice: "Practice", blockN: (i, n) => `Block ${i} of ${n}`,
    practiceCue: "Practice — feedback after each trial",
    legendF: "F", legendJ: "J",
    correct: "Correct", wrong: "Wrong", tooSlow: "Too slow",
    exit: "Exit experiment",
    paramsBaseline: "cue 500 ms · switch 50%",
    practiceDone: "Practice accuracy",
    startBlocks: "Start block 1",
    breakLabel: (i, n) => `Block ${i} of ${n} complete`,
    breakTitle: "Rest. The screen stays blank until you continue.",
    breakLead: "Next block is the same task with a new trial order. Switch cost is computed at the end, from all three baseline blocks together — not shown mid-experiment.",
    breakGo: "Continue", breakSkip: "Skip the rest",
    breakCount: (s) => `${s} s`,
    quitTitle: "Leave the experiment?",
    quitBody: "The trials you have done so far will be discarded.",
    quitYes: "Leave", quitNo: "Keep going"
  },
  result: {
    eyebrow: "Your result",
    titleSlower: "Switching was slower.",
    titleFaster: "Switching was not slower.",
    titleNull: "No clear switch cost.",
    estimate: "Estimated switch cost",
    ciLabel: "95% CI",
    ciLine: (lo, hi, includesZero) => includesZero
      ? `Your switching cost is between ${lo} and ${hi} ms. The interval includes zero, so this session cannot separate switching from noise.`
      : `Your switching cost is between ${lo} and ${hi} ms. The interval does not include zero.`,
    arithmetic: "The arithmetic",
    meanSwitch: "Mean RT, switch trials",
    meanRepeat: "Mean RT, repeat trials",
    diff: "Difference",
    accounting: "Trial accounting",
    accRows: [
      ["presented", "trials presented"],
      ["correct", "correct responses"],
      ["wrong", "dropped, wrong answer"],
      ["miss", "dropped, no answer"],
      ["fast", "dropped, under 150 ms"],
      ["slow", "dropped, over 2000 ms"],
      ["first", "dropped, first trial of a block"],
      ["afterError", "dropped, trial after an error"],
      ["used", "used in the estimate"]
    ],
    accuracy: "Accuracy",
    accShape: "by condition",
    accSwitch: "switch", accRepeat: "repeat",
    accCost: "Accuracy cost",
    flag: "You were faster on switch trials but less accurate, so the reaction-time cost overstates the switch cost.",
    blockMeans: "Block means",
    blockNote: "No population norms. We have not collected them, so these bars compare you with you.",
    spread: "Every dot is one usable trial.",
    interpretationTitle: "What this number is",
    interpretation: "Switch cost is the difference in mean reaction time between trials that changed the rule and trials that repeated it. It is a cost at one preparation time — the 500 ms cue you just did — not \"the\" switch cost of your brain.",
    exportCsv: "Export CSV", exportJson: "Export JSON", share: "Share card",
    nextAi: "Send the numbers to the AI",
    finalTitle: "Session complete.",
    tallyTitle: "Across sessions, on this device",
    tallyNone: "This is the first session on this device, so there is no running tally yet.",
    tally: (n, ai, per) => `${n} sessions. Mean absolute error: AI ${ai} ms, persistence baseline ${per} ms.`,
    prereg: "Success means the AI beats the persistence baseline over repeated runs. One run proves nothing.",
    shareNote: "The share card is a PNG drawn in this page. It carries the number, the interval and the demo line."
  },
  ai: {
    eyebrow: "AI / step 02",
    titleRead: "The AI reads your numbers.",
    titlePlan: "The AI plans the next block.",
    leadRead: "This is the exact payload. It is the only thing that leaves your browser.",
    payload: "Payload sent",
    notSent: "Not sent: your name, your keystrokes, your device, your timing hardware, or any raw trial.",
    modelLine: (model, at, ms) => `${model} · ${at} · ${ms} ms`,
    interpTitle: "Interpretation",
    ruleTitle: "Opening rule",
    ruleName: { shape: "shape", colour: "colour", size: "size" },
    guardNote: "A guard rejects diagnosis or ability language in the model's text and re-asks once. If it still fails, the page falls back to the rule-based plan.",
    planTitle: "Chosen condition",
    planReason: "Reason",
    predictTitle: "Prediction",
    predicted: (lo, hi) => `predicted ${lo} to ${hi} ms`,
    baselines: "Two baselines, computed without AI",
    persistence: "Persistence (this session)",
    prior: "Fixed prior",
    commit: "Run the block the AI chose",
    committed: (t) => `committed ${t}, before this block ran`,
    sealedTitle: "A prediction, not your result.",
    sealedBody: "The AI has read your numbers and committed to a prediction with an interval. It is locked until the block finishes.",
    sealedBtn: "Run the block",
    fallbackChip: "no AI: rule-based plan",
    aiChip: "AI plan",
    checkTitle: "Prediction check",
    actual: "Actual cost, this block",
    verdictIn: "Inside the AI interval.",
    verdictSame: "Outside the AI interval, same direction.",
    verdictWrong: "The AI got the direction wrong.",
    errorAI: "AI error", errorPersistence: "Persistence error", errorPrior: "Prior error",
    checkNote: "24 trials is noisy, and this block is a different condition from the baseline, so a gap between prediction and actual is expected.",
    conditionName: {
      cue200: "cue 200 ms — harder preparation",
      cue1000: "cue 1000 ms — easier preparation",
      switch75: "switch rate 75% — harder",
      switch25: "switch rate 25% — easier"
    },
    skipAi: "Continue to the results",
    running: "Running the block"
  },
  why: {
    eyebrow: "Why it matters",
    title: "The measurement is the product.",
    lead: "Anyone can put a model next to a chart. The interesting question is whether the model can be wrong in public.",
    sections: [
      ["A cost you do not feel", "Every time you answer a message between two lines of work, you pay a switch cost. It is small, it is real, and it is invisible without a measurement."],
      ["AI inside the loop, not beside it", "The model does not narrate. It reads the measured numbers, picks a real parameter change, commits to a prediction with an interval, and is scored against two baselines that use no AI. If it fails, the failure is on the page."],
      ["Built to be checked", "The method page names the paradigm, the citations, the exclusion rules and the confounds. The trial table shows every dropped trial. The interval is computed in the browser, so you can read the code that made it."]
    ]
  },
  method: {
    eyebrow: "Research notes / method",
    title: "How we measure switch cost.",
    lead: "The cue changes. The response keys do not. That makes it possible to isolate the time it takes to change rules.",
    toc: "On this page",
    sections: [
      ["The task", "A cue tells you whether to classify the next stimulus by shape, by colour or by size. This is a three-task switching paradigm: three rules share the same two response keys, and the cue on every trial says which one is in force. Keep your fingers on the same two keys throughout: the mapping never changes inside a session, so nothing you learn about the keys can be mistaken for switching."],
      ["The blocks", "Three baseline blocks of 17 trials, then one block of 17 under the condition and opening rule the AI chose. Practice is 10 trials with feedback. Each block holds 8 switch and 8 repeat trials, and every one of the eight shape x colour x size combinations appears exactly once in each condition, so the design is balanced rather than merely randomised. Fixation 500 ms, cue 500 ms, stimulus until you answer or 2500 ms, blank 350 ms. The cue appears on every trial; a trial is a switch trial if its rule differs from the previous trial's rule, and the first trial of each block is discarded because it has no predecessor."],
      ["The calculation", "Reaction time is measured from stimulus onset to your keypress with performance.now() on requestAnimationFrame. Exclusions: wrong answers, responses under 150 ms, responses over 2000 ms, the first trial of each block, and the trial after an error. Switch cost is the mean of the switch trials minus the mean of the repeat trials. The 95% interval is a percentile bootstrap: 1000 resamples with replacement, computed in this page."],
      ["What this cannot tell you", "It is not a diagnosis and not a measure of intelligence. There are no population norms, so the number is only comparable with your own later sessions. Mixing cost is not measured. The residual cost at a 500 ms preparation time is not the whole cost. Browser timing depends on your display's refresh rate and can jitter by tens of milliseconds, and the onset is logged per trial so you can see it in the export."],
      ["Design notes and confounds", "Congruency — whether shape, colour and size all point to the same key — is balanced by design (two of the eight combinations are fully congruent) and reported as a design property, not analysed: there are too few trials per cell to say anything. The key mapping is randomised per session. The cue-encoding confound is named, not solved: reading a cue word costs time, and that cost is part of what we measure."],
      ["The AI layer", "The model receives only the summary payload shown on screen, as JSON: trial counts, means, standard deviations, accuracy, the interval, the dropped counts and the current condition parameters. It returns a short interpretation, one of four named conditions, the rule to open the next block with, a one-line reason and a predicted interval. The page validates the JSON, clamps the interval to 0–600 ms, rejects diagnosis and ability language, and falls back to a labelled rule-based plan if the request fails. Temperature is low and fixed. The prediction is timestamped before the block runs and cannot be edited afterwards."],
      ["Credits", "Paradigm after Rogers and Monsell (1995), alternating runs; Monsell (2003); Kiesel and colleagues (2010) on task switching and cue encoding. Built by Mina Hany with help from AI tools, for the NeuroAI Hackathon. Model inference runs on Cloudflare Workers AI."]
    ],
    citationsTitle: "Citations",
    citations: [
      "Rogers, R. D., & Monsell, S. (1995). Costs of a predictable switch between simple cognitive tasks. Journal of Experimental Psychology: General, 124(2), 207–231.",
      "Monsell, S. (2003). Task switching. Trends in Cognitive Sciences, 7(3), 134–140.",
      "Kiesel, A., Steinhauser, M., Wendt, M., Falkenstein, M., Jost, K., Philipp, A. M., & Koch, I. (2010). Control and interference in task switching — a review. Psychological Bulletin, 136(5), 849–874."
    ],
    digitsNote: "Digits stay Western (0–9) in Arabic mode. Latin terms inside Arabic copy are kept left to right.",
    aiPrompt: "The system prompt sent to the model"
  },
  about: {
    eyebrow: "About",
    title: "A demo of a method, not a product.",
    lead: "SWITCHLAB is a five-minute task-switching experiment with an AI layer that has to commit before it can see the answer.",
    body: [
      "It was built for the NeuroAI Hackathon: neuroscience and AI in one working thing, not a deck about both. The neuroscience is a standard task-switching paradigm with a real exclusion pipeline and a bootstrap interval. The AI is a small model behind a server-side proxy, given structured numbers and a fixed menu of conditions, with its prediction sealed before the block it describes exists.",
      "Everything runs in the browser. There is no account, no database, and no server that stores your trials. The only outbound request is the summary payload shown on the AI screen, sent to a Cloudflare Worker that holds the model key.",
      "This is a demo of the idea. A real version would need many more trials, norms collected properly, and a model evaluated across many participants rather than one visitor at a time."
    ],
    builder: "Built by Mina Hany, founder and developer, with help from AI tools.",
    stackTitle: "What it is made of",
    stack: ["Plain HTML, CSS and JavaScript — no framework, no build step.", "Self-hosted IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono.", "Cloudflare Workers AI behind a proxy; no key in the page.", "Static hosting on GitHub Pages. Every number computed client-side."],
    repo: "Source on GitHub"
  },
  toast: {
    exported: "Downloaded", langLocked: "Language is locked during a block.", themeLocked: "Theme is locked during a block.",
    offline: "The AI request failed. The rule-based plan is being used and is labelled as such."
  }
};
