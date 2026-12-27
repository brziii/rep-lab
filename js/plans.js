// Ready-made plans. Each line: exercise, sets, lowest and highest reps, rest in seconds.
const day = (name, ...rows) => ({ name, items: rows.map(([ex, sets, lo, hi, rest]) => ({ ex, sets, lo, hi, rest })) })

export const PLANS = {
  'Upper / lower, 4 days': [
    day('Upper A', ['barbell-bench-press', 3, 6, 8, 150], ['chest-supported-dumbbell-row', 3, 8, 12, 120], ['dumbbell-seated-overhead-press', 3, 8, 10, 120], ['lat-pulldown', 3, 8, 12, 90], ['dumbbell-lateral-raise', 3, 12, 15, 60], ['cable-rope-pushdown', 2, 10, 15, 60], ['dumbbell-curl', 2, 10, 15, 60]),
    day('Lower A', ['barbell-squat', 3, 6, 8, 180], ['barbell-romanian-deadlift', 3, 8, 10, 150], ['machine-leg-press', 3, 10, 12, 120], ['seated-leg-curl', 3, 10, 15, 90], ['standing-calf-raise-machine', 3, 10, 15, 60], ['hanging-knee-raises', 3, 10, 15, 60]),
    day('Upper B', ['dumbbell-incline-bench-press', 3, 8, 10, 120], ['machine-seated-cable-row', 3, 8, 12, 120], ['machine-assisted-pull-up', 3, 6, 10, 120], ['cable-low-to-high-fly', 2, 12, 15, 60], ['cable-rope-face-pulls', 3, 12, 15, 60], ['dumbbell-hammer-curl', 2, 10, 15, 60], ['cable-rope-overhead-tricep-extension', 2, 10, 15, 60]),
    day('Lower B', ['barbell-hip-thrust', 3, 8, 10, 150], ['dumbbell-bulgarian-split-squat', 3, 8, 12, 120], ['trap-bar-deadlift', 3, 5, 8, 180], ['machine-leg-extension', 3, 12, 15, 60], ['machine-seated-calf-raise', 3, 12, 15, 60], ['kneeling-cable-crunch', 3, 10, 15, 60]),
  ],
  'Push / pull / legs, 3 days': [
    day('Push', ['barbell-bench-press', 3, 6, 8, 150], ['dumbbell-seated-overhead-press', 3, 8, 10, 120], ['dumbbell-incline-bench-press', 3, 8, 12, 120], ['dumbbell-lateral-raise', 3, 12, 15, 60], ['cable-rope-pushdown', 3, 10, 15, 60]),
    day('Pull', ['lat-pulldown', 3, 8, 12, 120], ['barbell-bent-over-row', 3, 8, 10, 120], ['machine-seated-cable-row', 3, 10, 12, 90], ['cable-rope-face-pulls', 3, 12, 15, 60], ['dumbbell-curl', 3, 10, 15, 60]),
    day('Legs', ['barbell-squat', 3, 6, 8, 180], ['barbell-romanian-deadlift', 3, 8, 10, 150], ['machine-leg-press', 3, 10, 12, 120], ['seated-leg-curl', 3, 10, 15, 90], ['standing-calf-raise-machine', 3, 10, 15, 60], ['kneeling-cable-crunch', 3, 10, 15, 60]),
  ],
  'Full body, 3 days': [
    day('Full body A', ['barbell-squat', 3, 6, 8, 180], ['barbell-bench-press', 3, 6, 8, 150], ['machine-seated-cable-row', 3, 8, 12, 120], ['dumbbell-lateral-raise', 2, 12, 15, 60], ['kneeling-cable-crunch', 2, 10, 15, 60]),
    day('Full body B', ['trap-bar-deadlift', 3, 5, 8, 180], ['dumbbell-seated-overhead-press', 3, 8, 10, 120], ['lat-pulldown', 3, 8, 12, 120], ['dumbbell-bulgarian-split-squat', 2, 8, 12, 120], ['dumbbell-curl', 2, 10, 15, 60]),
    day('Full body C', ['barbell-hip-thrust', 3, 8, 10, 150], ['dumbbell-incline-bench-press', 3, 8, 12, 120], ['chest-supported-dumbbell-row', 3, 8, 12, 120], ['seated-leg-curl', 2, 10, 15, 90], ['cable-rope-pushdown', 2, 10, 15, 60]),
  ],
  'Dumbbells at home, 3 days': [
    day('Home A', ['dumbbell-goblet-squat', 3, 10, 15, 90], ['floor-press', 3, 8, 12, 90], ['dumbbell-single-arm-row', 3, 8, 12, 90], ['dumbbell-lateral-raise', 3, 12, 15, 60], ['front-plank-on-elbows', 3, 30, 60, 60]),
    day('Home B', ['dumbbell-stiff-leg-deadlift', 3, 8, 12, 90], ['standing-dumbbell-overhead-press', 3, 8, 12, 90], ['dumbbell-reverse-lunge', 3, 8, 12, 90], ['dumbbell-hammer-curl', 3, 10, 15, 60], ['dead-bug', 3, 8, 12, 60]),
    day('Home C', ['dumbbell-bulgarian-split-squat', 3, 8, 12, 120], ['push-up', 3, 8, 15, 90], ['dumbbell-row-bilateral', 3, 8, 12, 90], ['single-leg-glute-bridge', 3, 10, 15, 60], ['dumbbell-tricep-kickback', 3, 10, 15, 60]),
  ],
}
