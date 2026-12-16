# Handover

Part of the dev-workflow skill. The last message of the Run phase has these sections, in this order, and nothing before them.

```
## Works now
<What the developer can do that they could not before, and how to see it: a command, a GraphQL query, an event on tap-eda.events, a path.>

## Verified
<Each check you ran and its result. Then anything not verified, and what blocks it.>

## Decisions I made on my own
| # | Question (yes = what I did) | Rejected alternative | Confidence, basis | → 100 | Cost to reverse |
<Every row of the decision log, lowest confidence first, written as the yes/no question the developer answers: "#2: Release the reserved stock when the payment fails?". Plain words; name what a domain term means the first time ("compensation (the saga step that undoes an earlier one)"). A decision at 95 or higher takes one line under the table instead of a row.>

## Only you can answer
<Numbered questions with your recommended answer and confidence. Omit the section when there are none.>

## Not done
<What is left, review findings you did not fix and why, any review or check skipped to save quota, and follow-ups you would suggest. Omit when empty.>

## Next
<One action the developer can take in under two minutes.>
```

Rules for filling it:

- A decision the developer made in Talk is not in the table. The table is only what you decided alone.
- Each confidence follows the Confidence section of SKILL.md: number, basis, and the `→ 100` check for anything under 90.
- Under "Verified", end with one line: the subagents dispatched and on which model.
- Nothing is pushed, posted or merged. Those are the developer's next steps.
- Then update the task's `context.md`.
