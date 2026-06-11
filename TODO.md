# TODO

- Animate tokens along the actual connection bezier curves instead of easing in a straight line between nodes.
- Add per-stage calendar editing (weekends, holidays, staggered shifts) on the node; the model already supports `businessDays` / `allDays`.
- Urgency-based routing and prioritization (urgent/emergent patients are generated but queues are FIFO).
- Scenario save/load (serialize the canvas graph + scenario settings) and side-by-side comparison.
- Sensitivity analysis and Monte Carlo batch runs across multiple seeds.
- Replace the day-bucket capacity approximation with a true event-queue engine so queue depth is observed rather than derived.
- Disease-site restrictions on paths/stages alongside the existing complexity restrictions.
- Treatment-course outputs: booked fractions by day and machine-level heatmaps.
