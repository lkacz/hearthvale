# Mindsettlers discovery audit

Discovery gives a new villager local senses, a small set of explicit starting facts and 34 actions. In Codex mode a pretrained model chooses what to attempt. It can bring prior knowledge. The browser demo uses a separate scoring algorithm, personal measurements, bounded memory, social evidence and seeded exploration. Physics, available actions, initial motives and language templates are designed by the authors.

**Current demo**. Press **P → Rules and formulas** for the observer catalogue. **Stimuli** breaks down live pleasure and suffering for one resident. **Learning & attention → Local choice** shows ranked alternatives, numeric contributions and sensitivity to individual adjustments. The comparison holds the options and random draw fixed. It cannot remove the role of experience in generating those options. The observer catalogue, local episode history and choice scores stay out of the model input. The [recent comparison](DISCOVERY.md) covers the new local controller. The experiments below describe earlier revisions.

The audit used the default **Learn from experience** setting. It covered the initial prompt, later evidence, real action execution, memory across lives, private and public records, and the asynchronous request path. It used no paid model decisions. Browser tests supplied controlled replies through the local server. Results about spontaneous behavior below describe the **offline demo**.

## What villagers can know

| Source | Available to the villager | Boundary |
|---|---|---|
| First turn | Body, feelings, Big Five traits, current belongings, six pack slots, clock, region, short visible directions and nearby entities | No global map, seed, nutrition table, regrowth schedule, undiscovered formulas or precomputed survival projections |
| Construction | The shared cottage plan, including 2 wood, 1 stone and 18 worker-seconds | No assigned plot. A survey finds candidate entrances. A builder must reach one and supply the materials. |
| Society | Current laws, open motions and their rationales, benefit categories, library previews and directed offers | No private packs, unpublished notes, another person's beliefs, explanations on open votes or the observer's diary |
| Experience | Actual changes to possessions, energy, health, pleasure and suffering, travel, actions and failures | Net changes can include gifts, theft, elapsed time or injuries. They support hypotheses but cannot establish causation. |
| Observation of others | Visible actions and the item visibly gathered, dropped or consumed. Speech can also be heard nearby. | Watching someone eat reveals neither its energy value nor their recipe. Reading a post preserves its attribution. A recipe attachment requires a deliberate read. |
| Reflection | Self-authored goals, beliefs, forecasts, personal meanings, social impressions and observed consequences | The engine records changes during a forecasted action or plan. The villager judges the forecast. The observer's journal is separate. |

The initial briefing explicitly includes fear of death, the cottage blueprint, how to submit actions and the request to consider personal experience and welfare in civic decisions. At night, villagers must consider both the library and the constitution. They may take no public action. They receive a daily opportunity to interpret their own experience. These are design choices. No particular occupation, personality outcome, vote, ally, social structure or survival sequence is assigned to the model.

The average initial prompt was **3,662 characters** across thirty openings versus **13,414** with full rules, about 73% shorter. At 09:00 on day six the mean per village ranged from 9,853 to 10,569. These are JavaScript string lengths. Token and credit use depends on the selected model and replies. The browser's **Usage & cost** panel reports actual runs.

## What changed during the audit

| Finding | Repair and regression check |
|---|---|
| A gift during a journey could be misidentified as the harvest. Long-running means could stop adapting. | Record the actual source, item and quantity separately from net inventory changes. Sum measured changes before rounding the mean. Test a concurrent gift and a 1,000-trial series. |
| Searches stopped after the first page. Older notes, forecasts, explanations, readings and social evidence were difficult to recover. | Page through private memory, library and council records. Find a discussion from any surviving reply or search for an author. Check exact post IDs, multiple pages, old ballot reasons, rebirth and reload. |
| Delayed acceptance could buy goods at a changed price. | Bind acceptance to the reviewed offer at dispatch, including travel and later steps of a plan or tool. Recheck availability in person. Sellers see and may withdraw their own offers. |
| A survey could reveal an unseen person or the state of a distant building. Deposits were hard to find after ordinary sightings expired. | Mask hidden blockers during survey and revalidate on approach. Give each depositor private receipts for their own goods. Older saves require recorded ownership, depositor and time. |
| Civic records disclosed exact bonuses. A duty could become due during a delayed response. A malformed filter could broaden a proposal. | Describe benefit categories. Match the duty round and opportunity at dispatch and application. Reject malformed filters and require evidence before naming a manufactured product in a binding rule. |
| The demo requested goods without using evidence of supply. Its publication policy could never reply. | It can use witnessed harvesting and voluntary prices to propose a trade or counteroffer. It can compare its own measured result with a relevant post it read. These options live in the local policy. The model receives observations and chooses its own terms. |

The memory inspector now supports the same personal lookup as a villager. Open **Learning & attention → Memory**, enter a search or leave it blank to browse. **Model view** previews the next input. Neither inspection spends tokens or changes the villager's experience. A villager's own lookup takes an action.

## How much does experience change a choice?

Every 20 seconds the audit recorded each living villager with at least one completed trial. For each frozen observation it asked the offline policy to choose twice and checked that the command repeated exactly. It then removed one information source at a time while preserving the clock, personality, life, trial count and initial random state. The probes never acted on the world. Some sampled villagers were already busy.

| Information removed | Paired observations | Changed command | Changed action type |
|---|---:|---:|---:|
| Recent trials and aggregate outcomes | 3,557 | 2,949 | 2,571 (72.3%) |
| Learned recipe list when present | 3,497 | 1,737 | 1,395 (39.9%) |
| Opinion list when any score was nonzero | 3,514 | 272 | 167 (4.8%) |

A changed command can mean a different target, text, vote or step. A changed action type means the top-level verb changed. A different experiment can also change the set of available alternatives and the number of random draws. These probes show dependence on evidence. They do not measure intelligence, welfare gains, causal effects on survival or the behavior of a live Codex model. A separate controlled test reverses the measured benefit of two foods while holding the rest of the situation fixed. The demo's preference reverses even in a later life.

## What the three villages did

Each world started at 09:00 with ten villagers. The simulation advanced in 0.05-second steps. The first table stops at the fifth midnight, 2,220 elapsed seconds. Counts are cumulative. A recipe counts once per learner according to its first source. Several villagers can discover the same recipe independently.

| Seed | Decisions | Trials | Own discoveries | Recipes from others | New cottages | Penalties | Deaths |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 11 | 7,048 | 8,052 | 11 | 39 | 3 | 94 | 15 |
| 71 | 6,973 | 7,852 | 12 | 66 | 1 | 33 | 27 |
| 216 | 7,232 | 8,034 | 8 | 43 | 6 | 295 | 50 |

The second table extends through 09:00 on day six, 2,400 seconds. The audit counted motions as they closed, even after they rolled out of the 80-entry history. The vote column excludes authors' automatic votes.

| Seed | Trades | Posts | Replies within posts | Reads | Explicit votes | Bans adopted | Duties adopted | Laws repealed | Elections won |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 11 | 9 | 285 | 35 | 567 | 909 | 26 | 7 | 28 | 6 |
| 71 | 8 | 383 | 34 | 591 | 598 | 18 | 7 | 18 | 6 |
| 216 | 8 | 353 | 35 | 538 | 1,051 | 64 | 12 | 70 | 6 |

All 150 nightly reviews in these runs covered both topics before dawn. The social results expose several limitations.

- **Barter remained difficult.** Before adding the offline options for supply observations, counteroffers and relevant replies, 21 of 503 offers still open at the end of their first tick matched the recipient's holdings. After those changes, 64 of 499 did. Completed trades increased from 7 to 25 and replies from 0 to 104 across the same three seeds. Matching holdings alone never implies willingness or ability to trade. No agent received the audit's inventory checks.
- **Law changed often.** There were 134 new bans and duties and 116 repeals. Seed 216 combined frequent repeal, many penalties and many deaths. The data cannot establish which caused which. A vote requires a reason, but the engine cannot verify sincerity.
- **Elections were narrow.** All three local villages elected six titleholders and recalled none. The demo has authored nomination templates. Recall and dissent are possible and tested with controlled decisions. These runs give no evidence of spontaneous leadership turnover.
- **Evidence is bounded.** There are 12 recent trials plus up to 24 representative older contexts, 48 aggregates, 24 notes, 24 distinct beliefs, 12 recent forecasts plus retained goal predictions, nine attributed readings and 48 locations. A short sample appears on ordinary turns. The public library retains 240 posts. A saved world cannot recreate records already discarded.
- **The model has formal freedom within a finite world vocabulary.** It can create, teach and run combinations of existing actions, build cottages, administer supplies, negotiate, speak, publish, propose bans and duties, justify repeal and elect or recall titleholders. Plans and habits end at chosen or engine limits. The engine defines possible buildings, formulas, benefits, enforceable predicates and penalties. Free-text ideas become executable only when expressible through these primitives.
- **Learning changes future input.** There is no model-weight training here. Pretraining, personality effects, attention thresholds, the action schema and the fixed environment all influence outcomes. The demo contains authored experiments and prose. Model decisions use a separate path. A rejected turn leaves the choice with that villager.

## Reproduce the checks

Run these commands from the project directory with the dependencies installed. They require no signed-in subscription.

```powershell
npm test
npm run test:browser
node tools/discovery-trials.js 11 71 216
node tools/emergence.js 11 71 216
node tools/agency-audit.js 11 71 216
```

The test run passed 451 Node tests and 41 browser tests. The browser exercises actual request batching, separate observation streams, delayed replies, plan execution, invalid actions, UI and persistence using controlled model responses. The paired probes and five-day runs use the deterministic local policy. [Raw measurements](audit/measurements.json) include the intermediate offline comparison and the final runs.

Focused checks cover [information and consent](tests/audit-agency.test.js), [memory](tests/audit-memory.test.js), [construction and deposits](tests/audit-physical.test.js), [civic mechanics](tests/audit-civic.test.js), [offline decisions](tests/learner.test.js) and [browser interaction](tests/browser.spec.js). See [the decision interface](CODEX.md) and [the Polish summary](DISCOVERY.md).
