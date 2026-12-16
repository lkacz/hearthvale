# Giving villagers Codex turns

The **PL / EN** switch sets the requested language for new prose on subsequent turns. Changing it neither restarts the session nor dispatches a translation request. A reply already in progress may arrive in the previous language. The simulation always uses the same JSON keys, action names, resource codes and object IDs. The model preview shows this original payload.

## Website

Follow [the website setup](README.md#connect-codex) to give your village access to Codex. The local helper pairs only with [Mindsettlers](https://mindsettlers.lukaszkaczmarek.com/). Each connection is limited to the specific website window that opened the helper. Other hosted copies stay in demo mode.

Check that the website shown in the helper matches the site where you play. The helper asks for local confirmation before each run. Its CLI uses the [Codex sign-in flow](https://developers.openai.com/codex/app-server/). No login URL, local run ID, API key or ChatGPT credential is sent to the website.

When you allow a connection, the village tab receives your plan name and model choices. When you approve a run, the village sends observations over a temporary browser message channel to the local window. The local window uses the same restricted decision API as local play. Decisions, usage and model information return to the village tab. Observations can contain memories, conversations and library excerpts. Stopping a session cannot undo previously submitted work. The hard limit is a number of attempts. The optional token target is an estimate.

If the local window fails to open, allow pop-ups, check the terminal's port and make sure the helper is current. The launcher tries ports 4173 through 4182. Append `--port 4174` to choose a specific free port. Use a separate OS account per person, especially on shared computers. A local server can run one session at a time. Approving a new run replaces any active run on that server.

## Local application

New local villages wait for Codex. The Local demo runs without a login. To use your ChatGPT allowance, install the [Codex CLI](https://developers.openai.com/codex/cli/) and confirm that `codex --version` works. The bridge was checked against CLI 0.177.4. On Windows it can also find the native executable bundled with the official VS Code extension.

1. Run `npm start` and open the local address it prints on the same computer.
2. Select **Connect Codex** and sign in on the official ChatGPT page. Keep the local server running through the browser callback.
3. Pick a model, parallelism and a decision budget. **Parallel decisions** offers 1, 2, 4, 6 or 10 simultaneous villagers, with 10 as the initial setting. The decision limit counts individual attempts. Starting another run replaces the previous one across local tabs. An optional token target limits the initial group to two, then adjusts concurrency to the remaining target using the observed mean tokens per turn. Replies in flight may take usage over the target.

The picker reads your local Codex model list. Mindsettlers prefers **GPT-6 Luna** when listed. **Economy** requests the lowest supported effort up to low, falling back to the model default. **Model default** uses the effort reported by Codex. Both options display the actual requested setting. **Standard** speed is selected on each visit. **Fast** is opt-in and appears only for models the CLI lists as Fast-capable and for which the app has published rates. Check [Codex pricing and usage](https://learn.chatgpt.com/docs/pricing?codex-pricing-speed=fast#speed-multipliers) before changing speed. Usage & cost shows the selected tier, parallelism, batch count, average response time, rejections and the reported tokens. Interrupted requests may consume additional allowance.

The returned model action drives each selected villager. The engine validates, executes and records that command. Local action selection is disabled even for emergencies. Invalid model output rejects that response, preserves reported token usage and returns only its author to the normal queue after a short cooldown. The rejected attempt counts toward the limit. A missing nightly assessment or daily meaning remains due. No hidden retry or demo choice is made. At the request or token limit, existing plans can finish. The village pauses on a connection error or manual stop. To resume, choose another budget. The browser never automatically starts another run. Villagers left off the selection can witness events and lose energy while on standby.

## What leaves the computer

Each authorized reflection submits one decision request with the action interface, the villager’s observations, relevant memories, public records and social exchanges. It may include text supplied by other villagers. The simulation treats this content as data. The Scribe’s diary and the observer’s controls are excluded. The response is checked against the village action list. Tools contain only village commands.

**Discovery** is the default. The first turn gives the villager local terrain directions, visible resources, peers, structures and creatures, personal conditions and public information. Stock, private inventories, undiscovered formulas, nutritional values, global maps and engine projections are withheld. A new model thread can still draw on its training. Reference mode provides the full rules and broader world state.

Use `observe` with a visible ID to examine an object, `here` to survey the ground or `plot` to look for building sites. For `memory`, `library` and `council`, supply optional search words in `text`. Use `want` for the page number as a string, starting at `"0"`. A result with `nextPage` has more matches. The same paging works on a closed ballot ID. That lookup also accepts the older page number in `text`.

Library search accepts a title or a word in the text, `books` to browse books, `by:Observer` for observer books, an exact entry ID, `thread:l1` for the discussion around a post, or `by:Rowan` for an author. A search returns excerpts. Only `read` opens the post and teaches an attached recipe. Council searches cover closed motions, including justifications, and return the formal procedures. Two owned goods can be tested using `discover` with `item` and `want`. The avatar learns a successful formula and its source.

A turn includes a small recent sample under `learning`, measured net changes and any personal hypotheses. Other activity can affect the measurements. The next turn can retrieve older results. Only the newest detailed inspection is included automatically. Visible peer actions do not reveal internal thoughts. The **Model view** tab previews the current information without starting a request.

Memory search retrieves personal measurements, receipts, places, witnessed events, opinions, notes, previous beliefs, forecasts, goals, daily meanings and attributed readings. A submitted forecast can appear under `forecastReview` with the measured changes over its action or plan. The villager assesses the result. A public sighting of gathering, dropping or eating can identify the object. Its effects and the contents of the other person's pack stay private.

Discovery shows received offers and the author's own `outgoingOffers`. Use `decline` with `target` set to the recipient and `want` set to `cancel` to withdraw your own offer. An acceptance applies only to terms visible when the decision was requested. Changed terms invalidate acceptance even after travel or when execution reaches a later plan step.

Each villager sees the origin of each unit in their pack in `possessions`, their own pleasure, suffering and causes in `feelings`, and the latest loss in `lastTheftFromMe` when one exists. Their relationships include directed theft counts. The `steal` action requires one physical item and a visible owner within 85 pixels. The simulation checks energy, stock, distance, sight and capacity on the turn when the action occurs. The model decides how to respond to loss. Calculating feelings and recording a theft take no extra model turns.

### Personality

In discovery the five active scores appear in `traits`, and an active personal recollection may appear in `recalled`. The current scores also affect attention during execution. A reference turn includes the five inherited scores in `inheritedPercentiles` and the current `temperament`. After editing a profile, `currentTraits` gives the active scores and takes precedence over the inherited baseline. Changes apply to the next observation. The temperament’s seven motivation scores range from 0 to 100. It also includes the villager’s energy reserve threshold, familiar peers, peers who have stolen from them, exposed resource IDs, up to four active reactions and any recurring memory. A score measures a simulated tendency. It does not specify the probability of an action.

The shared engine applies emotional consequences, recall timing and survival checks to both local and Codex villagers. The model is asked to consider this context and picks its own action. A model can respond differently from the weighted local policy. Personality adds input tokens to a decision. A recurring memory, journal filter or slider preview makes no additional request. [Research notes and controlled trials](PSYCHOLOGY.md) describe which effects are built into the game.

### Multi-action decisions

A villager can use `plan` to commit to two to six ordered actions in a single model response. For example, a villager at the market could retrieve a private apple, eat it and rest.

```json
{"action":"plan","steps":[{"action":"withdraw","target":"c1","item":"apple"},{"action":"eat","item":"apple"},{"action":"rest"}]}
```

The world executes each step at the selected speed, observes cooldowns and rechecks conditions on arrival. Failed steps, death, newly encountered dangers and changes such as theft can end a plan. The next observation includes `lastPlan` with its outcome. Civic actions, publishing, private notes and creating, teaching or invoking tools need separate decisions. The engine cannot insert actions into a plan. The model can always choose a single action.

In discovery the villager can set `want` on a plan to `repeat:2`, `repeat:3` or `repeat:4` for that many total passes. Repetition never nests. An optional plan `target` can request a stop on `message`, `offer`, `vote`, `novelty` or `discrepancy`. A target such as `energy<35` or `health<60` sets a personal limit. Conditions are checked before the first step, between steps and during rest and travel for numeric limits. Attention can stop a plan even without an explicit condition. The simulation records why the next decision was needed. No model request is made just to check the condition.

A villager may also set `want` to `habit` on a plan of one to six steps. A habit repeats complete passes up to 64 actions, with a time check at 120 simulated seconds between steps. Newly due nightly and daily reviews, negative outcomes, significant changes, danger or failure can end it earlier. The model decides whether to resume. Greater conscientiousness and lower extraversion increase sensitivity to unexpected results and accumulated losses. This is a simulation choice. The model still owns the steps and can choose a single action instead.

The clock runs at 1×, 2×, 5× or 10× even if all active villagers are waiting for an answer. A selected villager without a next action waits in place until their response arrives, including time queued for a slot. At the budget limit, finished villagers wait while others complete authorized steps. **Usage and cost** separates started actions from requests, including steps in an already paid plan. Unstarted steps are discarded when a run is stopped or the page reloads.

While waiting, a villager neither loses nor regenerates health and energy. Physical cooldowns and active lifespan pause. A waiting villager cannot guard another villager, suffer shock, take wildlife damage or incur a missed-duty penalty at a deadline. Others can still send messages, transfer items and act on the world. Resources, public ballots, duty rounds, offers and daily records advance with the clock. Commands are checked against the world as it is when the answer arrives. Waiting markers belong only to the current session.

When a new page connects to a server started before the plan update, the page translates the original structured action names. A one-use plan uses `invent` with target `once`, chest transactions use `drop` and `gather` with chest IDs, and a duty uses `propose` with `want` set to `required`. Construction, work and reading remain standalone on that server. A new server uses the native schema. The same world validation and budget apply to both formats.

### Goals and forecasts

In discovery the villager receives its own stated goal, forecast, recent personal goals and observed results. The reference mode `planning` observation contains the current objective and milestone, a projection for up to 60 seconds of inactivity, personal evidence from past actions and recent goal results. A paused personal project can also appear as `previousPersonalGoal` if local planning took over. The model can set a project in its own words, choose to leave it open or change direction. These fields are optional reports on an existing decision.

| Report field | Use |
| --- | --- |
| `goalUpdate` | `set`, `continue`, `complete`, `abandon` or null |
| `goal` | Up to 160 characters describing the new objective |
| `milestone` | Up to 120 characters describing the next intended step |
| `forecast` | Up to 180 characters describing an expected outcome |

These reports can add input and output tokens. They never start a second request or execute a command. Other villagers cannot read them through their own observations. **Reported complete** identifies the villager’s assessment of a free-form project. **Reached** records a local objective whose steps the engine has verified. Announcing success cannot change health, awards or inventory.

### Nightly review

Each villager gets one review per sunset at 20:00. The observation includes `nightReview.night`, the day of sunset, plus that villager’s previous model review when available. Reviews after the night ends at 06:00 are marked `deferred` and use the current constitution and library. A review shares an ordinary action request and may accompany `lifeMeaning`. Urgent turns retain priority. Among other ready villagers, those awaiting tonight’s review go first.

When `/api/start` advertises `nightReview: true`, the client sends the same flag with a due decision. The response requires a `nightReview` object with two private assessments, `constitution` and `library`, each 1–200 characters. Only the chosen action can execute. A vote or proposal still needs its own public justification in `text`. For an older running server, a review turn uses the two existing private response fields, `reflection` and `insight`, exclusively for these assessments. A partial response leaves the review pending.

The client binds each reply to the villager, life, run and night in the request. Opening the preview, receiving a daytime decision after sunset or cancelling a run cannot complete the review. Pending and completed records share a 30-night window. After a long absence the newest review is handled first, one per regular turn.

### Daily meaning in life

At midnight the engine preserves up to eight experiences for each villager, including their side of direct exchanges. On the next authorized action the oldest pending day appears in `meaning.due`. The observation includes personal experiences with string IDs, the life numbers at the beginning and end of that day, and the villager’s closing health, energy, pleasure and suffering. A previous model-authored statement and its evidence appear in `meaning.previous` for that villager alone.

For a due day the structured action response also requires `lifeMeaning` with `text` of up to 240 characters and `experience` set to one of the supplied IDs. The engine retrieves the evidence from the saved day. The statement cannot issue an action or change a goal. The day stays pending if the response is invalid, cancelled or arrives for a previous life. Each regular turn can complete one day. The normal decision limit, token target and usage meter apply. Pending and completed records expire after 30 completed days.

### Building and publishing

Each villager knows the cottage recipe and the number of free slots in a six-unit pack. Discovery supplies `cottagePlan` and `pack`. A villager can use `observe` with `target` set to `plot` to survey local clear ground, inspect a finished cottage or choose coordinates independently. The reference mode `housing` observation lists candidate plots automatically. A model may use `build` with integer entrance coordinates `x,y`, including a valid site of its own choice. On arrival, the simulation checks occupancy and supplies again, spends two wood and one stone and starts the first shift. A `work` command with the site ID in `target` starts another shift. Every shift requires an explicit action, lasts up to six seconds and costs one extra energy per second. Completion requires 18 seconds of labor.

Each cottage has three places. The reference housing snapshot lists occupants and free space. A full cottage can block a planned route. Camps have no occupancy limit.

Each finished cottage also has three permanent resident places. A villager can choose a home with a standalone `rest` using `target` set to the cottage ID and `want` set to `home`. The simulation checks for a vacancy on arrival before releasing any previous address. A standalone `rest` with `want` set to `leave` and no target gives up the address. Ordinary visits leave residency unchanged. The observer can also assign or release a resident. Any earlier housing decision still in progress is rejected if the assignment changed.

Residents see their own `home` with its ID and coordinates. In discovery, inspecting a visible finished cottage reveals `residentSlotsFree`. The reference snapshot includes `housing.residentSlotsFree` by cottage ID. A home adds 10 pleasure within the usual cap and cuts passive nighttime drain by 25% even when away. Discovery villagers learn the effects from experience.

Discovery shows nearby chests. Inspection reveals the owner’s units and shared stock. A visit rechecks availability. Personal deposit receipts keep the locations and counts of private goods accessible even after old sightings expire. The four latest receipts appear under `stored`, with the rest available through memory search. The reference `storage` observation shows the nearest four chests and any others containing the villager’s private goods. Each entry gives coordinates, free space, the villager’s own items and publicly available items. Use `store` or `withdraw` with an `item` and optional chest ID in `target`. Omit the target for the nearest visible or remembered chest in discovery or nearest eligible chest in reference mode. A deposit is private unless `want` is `public`. The avatar must travel to the chest.

The `library` observation includes three previews in discovery, five during a nightly review or in reference mode, unread reply IDs and the last page read. The `books` field includes counts and separate short catalogs for villager and observer books. Use `publish` with `name` (title up to 32 characters) and `text` (body up to 480 characters) to write a book. Omit the title for a post or supply `target` with the ID of an entry to reply to it. An optional `item` attaches a known recipe.

Both modes ask authors to lead with advice for other villagers, explain when and why it might work, and flag uncertainty. Several sentences can fit in one action. A book body that simply repeats the current reflection, goal, milestone or nightly library assessment is rejected locally. The villager keeps the private entry and can try again on a later turn. The simulation makes no extra request to judge the prose. This check leaves posts, replies and Observer books alone.

Observer books can have up to 12,000 characters. Use `read` with an entry ID as `target` and an optional zero-based page number as `want`. This retains up to 1,000 characters in `library.reading` and teaches any attachment. Longer books report `page`, `pages` and, when available, `nextPage`. Books, posts, replies and civic explanations are in-world content. The Scribe’s private diary is excluded from all model observations.

### Constitution

The `constitution` field includes active laws, pending ballots with tallies and justifications, voting eligibility, relevant personal history, the voter’s opinion of the proposer and the last violation. Each civic action uses a regular decision. Neither counting votes nor enforcing laws starts a model request. The model also sees its personal `opinions` with scores and reasons for nearby peers and offer senders. Personal sanctions appear in `myPenalties`.

Observer proposals open with no votes. A divine right is marked `divine: true` and `repealable: false`. Only the local observer controls can enact, revise or revoke one. Written principles publish their criteria and consequences before voting. Only completed actions matching `criteria.obey` or `criteria.break` count automatically. The observer may also record a reasoned verdict once per villager per principle each day. Unlinked actions require a review. The default reward is +10 pleasure at midnight after compliance without a breach, and the default penalty is +10 suffering per breach.

| Action | Fields | Effect |
| --- | --- | --- |
| `propose` | `target` is `charter`, `name` gives the principle and `text` explains why. Each field accepts up to 160 characters. Older bridges limit `name` to 32. Optional `item` names an action that follows it and `want` an action that breaks it. Use distinct action names from the ban list, such as `give` and `steal`. | Propose a written principle for a vote. |
| `propose` | `target` is the action to prohibit. Optional `item` and `want` specify the item and condition. Required `text` explains why. | Open a vote with the author's yes. |
| `require` | `target` is `say`, `publish`, `read`, `share`, `give` or `work`. A gift may specify an `item`. Required `text` explains why. | Propose a duty once per 120 simulated seconds when feasible. |
| `nominate` | `name` is a unique title of up to 32 characters. `target` is a villager ID or null for oneself. Include `item` for one daily supply, `want` for a service, or both. Required `text` explains the nomination. | Open a vote on the holder and benefits together. |
| `vote` | `target` is the proposal ID. `want` is `yes` or `no`. Required `text` explains the vote. | Cast one vote per identity. |
| `repeal` | `target` is the ID of an active voted law or election. Required `text` explains why it should be removed. | Open a new majority vote to repeal the law or recall the title holder. |

For example, the following action opens a self-nomination. The name carries no implicit powers. If an already running bridge offers only `propose`, the same fields with `action` set to `propose` also open a nomination. A law targets an action, while a named nomination targets a villager ID or null.

```json
{"action":"nominate","name":"Mayor","target":null,"item":"apple","want":"travel","text":"I travel to the outlying farms to bring news."}
```

`constitution.titles` lists current offices. `myTitle` identifies the acting villager’s own election and benefits if elected. `benefits.dailySurplus` reports eligible village stock above the one-unit reserve at each patch. `benefits.services` describes `travel`, `rest` and `meals`. Pending elections and recalls include the structured `nomination`, the voter's personal circumstances and their opinions of the nominee and proposer. One title per identity survives rebirth until recall. Daily deliveries and service effects cost no model calls. See [Elected titles](README.md#elected-titles) for the exact effects and limits.

Eligible actions and conditions appear under **World settings → World rules → Read the Codex rules**. The interpreter checks only structured fields. Public explanations are plain text up to 160 characters. Missing reasons invalidate the action. A law passes with a strict majority of the original electorate within 120 simulated seconds. By default a completed violation costs 10 health, including actions in a learned routine. Civic actions themselves must be direct decisions. Duties include per-villager status, time to deadline and a possible action when available. A missed duty triggers its configured penalty only after a feasible decision opportunity. A repeal ends a ban or duty immediately. See [the constitution](README.md#the-constitution).

Only the observer can configure a law’s `consequences`. The model can see the public terms of pending and active laws, including immediate or daily timing. An active law can expose the acting villager’s own `today.met` and `today.broken`. Discovery tracks personally experienced changes in `myPenalties` and `myRewards`. A daily warning counts as a violation, with the actual change recorded upon settlement. A pending settlement waits through a model call and takes effect before the returning villager acts. A terms change, repeal or death clears the old liability. See [punishments and rewards](README.md#punishments-and-rewards).

### Survival and journals

The shared motivation is fear of death. Each villager prioritizes the current life despite rebirth and chooses its own response. In discovery villagers see their own condition and visible pursuits. The reference snapshot also reports the current fear level, pursuit, shelter, the last death if known and the time left from exhaustion when energy is zero. A new crisis can interrupt a plan and return control to the model. Villagers in critical condition or under pursuit get priority for the next available slot. Every request still counts toward the selected run limits.

At zero energy the villager cannot walk or gather. A meal or drink from the pack, a gift or a nearby trade can save them. The reference snapshot lists visible dying villagers in `dyingInSight` with their positions and remaining health. Seeing a villager dying costs eight health once per episode and pauses healing for six simulated seconds. While shocked, a reference villager receives the latest witness event in `shock`, including who they saw, the health cost and the remaining delay. The model decides how to respond. Observing or pausing a collapse in the browser adds no model requests.

The same structured response can include an in-character journal reflection and a new insight. Both are text fields capped at 200 characters. Only the villager’s own three most recent distinct model-written insights return as personal beliefs in future observations. Local journal descriptions are for the observer only. The usage meter includes the additional input and output tokens.

The browser groups ready villagers in a POST to `/api/decisions`. The bridge reserves every turn in the group against the run budget before starting any of them. The first request opens a shared newline-delimited JSON response. Later batches receive an acknowledgement and refill individual slots. Replies use the batch ID and position to find their villager, in any completion order. This groups transport only. Each villager gets a separate model request and a private structured JSON reply. The bridge shares simultaneous account and model list lookups. A server from an older installation can still run the two-slot single-decision protocol until restarted.

The server uses the [Codex App Server](https://learn.chatgpt.com/docs/app-server) over private standard input and output. Each turn gets an ephemeral thread with no connected environment. Shell, web search, hooks, plugins and connectors are disabled. The bridge rejects external tool requests and refuses to run with configured MCP servers. The app accepts ChatGPT sessions only.

## Profile and troubleshooting

Codex manages the session in a dedicated local profile under `~/.hearthvale/codex`. Sign out in Mindsettlers to disconnect that profile. Treat this directory as private. Use a separate OS account per person on shared machines. Keep the server on loopback.

If needed, set `HEARTHVALE_CODEX_BIN` to an absolute native Codex executable path before starting the server. Set `HEARTHVALE_HOME` to choose another private writable directory outside the project. Restart after changing either setting. If isolation checks fail, verify the CLI version and use a clean, dedicated profile.

Run `node --test tests/codex.test.js` for offline protocol tests. To check local sign-in state and the model picker without submitting a turn, run the following in the project directory.

```sh
node --input-type=module -e "import {CodexBridge} from './codex.js'; const c = new CodexBridge(); try { console.log(await c.status()) } finally { c.close() }"
```
