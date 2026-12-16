# Personality in the village

The Big Five describe tendencies. In [three studies sampling everyday behavior](https://pubmed.ncbi.nlm.nih.gov/11414368/), people varied considerably from one situation to the next while showing stable differences in their average behavior. A village can reflect both findings by weighing traits on every decision while letting hunger, danger and relationships change which choice looks best.

## What the evidence supports

| Trait | Findings in people | Possible interpretation in the village |
| --- | --- | --- |
| Neuroticism | [Three diary studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC7928268/) linked neuroticism to more repetitive thought and stronger distress in response to it. [Rumination and curious reflection](https://pubmed.ncbi.nlm.nih.gov/10074710/) have distinct motivations. A [meta-analysis of coping](https://pubmed.ncbi.nlm.nih.gov/18072856/) linked neuroticism to both withdrawal and seeking support. | A theft may come back to mind more often and make another encounter with the thief feel costly. Approaching a trusted friend may still bring relief. |
| Extraversion | [Research on social experience](https://pubmed.ncbi.nlm.nih.gov/25603131/) connects extraversion with rewarding interactions and positive affect. [Four studies, including a cross-cultural comparison](https://www.apa.org/pubs/journals/releases/psp793452.pdf), linked extraversion with sensitivity to rewards. [Experiments on reward response](https://pubmed.ncbi.nlm.nih.gov/22582899/) found a clearer link to enthusiasm than to quiet contentment. | A promising exchange or rich harvest may feel exciting enough to justify a longer, more exposed journey. |
| Openness | In [two studies of curiosity](https://pubmed.ncbi.nlm.nih.gov/34914411/), openness and intellect predicted seeking trivia answers. The association did not extend to learning a reward outcome early. | Discovering how ingredients interact or testing a new tool may be particularly satisfying. Pure chance may hold little appeal. |
| Conscientiousness | [Two goal-setting studies](https://www.research.ed.ac.uk/en/publications/how-to-get-things-done-tight-linkage-of-conscientiousness-with-tw/) linked conscientiousness to self-reported motivation to set goals. A [review of workplace studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC6859351/) also points to goal prioritization and commitment. | Completing a plan to replenish supplies may feel rewarding. Losing the last ingredient may be especially frustrating. |
| Agreeableness | A [broad research synthesis](https://pubmed.ncbi.nlm.nih.gov/35220818/) links agreeableness with investment in relationships and teamwork. Across [economic games](https://pubmed.ncbi.nlm.nih.gov/31841013/), personality associations with prosocial choices were generally modest and depended on the opportunities available. | Sharing scarce food may have an emotional reward that competes with the personal cost of going hungry. |

## Limits on interpretation

**Risk depends on how it is measured.** A [meta-analysis of risk propensity](https://www.sciencedirect.com/science/article/pii/S0092656622000198) found weak to modest associations with the Big Five. [Frey and colleagues](https://pubmed.ncbi.nlm.nih.gov/28983511/) found little agreement between self-reported willingness to take risks and behavior in incentivized tasks. Making extraverted dwellers more willing to brave danger for resources is a game hypothesis. It is worth tracking how often they approach rewards separately from how often they enter danger.

**Feelings and health are distinct outcomes.** A [meta-analysis of 298 samples](https://pubmed.ncbi.nlm.nih.gov/35801622/) found clearer personality associations with perceived stress than with physiological stress responses. Pleasure, suffering and any resulting health penalties here are invented simulation mechanics. The studies do not establish how many health points a witness should lose or how strongly any trait should affect a choice.

## What Mindsettlers actually computes

The simulation draws five independent, uniform scores from 0 to 100 for each new villager. They persist across lives. These are game values with no population norms. The field name `inheritedPercentiles` is retained for compatibility. The values do not come from a personality questionnaire, a genetic model or a clinical assessment.

[Personality](public/personality.js) converts the scores and current situation into seven tendencies. [Local decisions](public/sim.js) use them to change the relative weight of available actions. A choice depends on what else is possible. An increase in willingness to socialize can reduce gathering in a crowded market even if supplies have become more appealing. [Survival checks](public/survival.js) handle emergencies first. A hungry villager may take the only route to food even when afraid.

| Higher score | What becomes more attractive | What can hurt more |
| --- | --- | --- |
| Neuroticism | Keeping energy in reserve, safer patches, familiar company during distress, relief after exhaustion | Injuries, theft, danger, declined offers, contact with a previous thief and recurring bad memories |
| Extraversion | Gathering, conversations, trade and some trips to exposed supplies | Arriving too late for an expected harvest |
| Openness | Unfamiliar sources, new regions, inventions and learning recipes or tools | Trying two available ingredients and learning no recipe |
| Conscientiousness | Preparing for hunger earlier, routine tools, finishing a craft | Low reserves, failing a planned harvest or breaking a law |
| Agreeableness | Giving, receiving help, sharing information and protecting others | Taking someone’s possessions and witnessing distress |

**Memory.** A villager can hold up to five recent concerns. Only experienced events qualify. A theft can resurface for 90 simulated seconds and a death for 220, including after rebirth. Neuroticism changes both the interval between recollections and the intensity of the response. A recollection increases caution for up to 12 seconds. It never creates another theft or physical injury. A villager with no adverse experience has nothing to revisit. The 48-entry journal displays these occurrences independently of how long they influence the villager.

**Relationships.** A gift, trade or three direct exchanges can make someone familiar. Theft takes precedence over that label. A familiar conversation can bring relief during shock or a recollection. A stranger can provoke unease in the same circumstances. The simulation treats familiarity as a rough sign of support. It does not interpret message sentiment.

**Feelings.** [The emotional calculation](public/experience.js) combines health, available energy, theft, shock and fading reactions. Repeating an event refreshes its effect. Up to ten distinct kinds of reaction can be active. Combined recent rewards contribute up to 25 points before scaling for available room and distress. Recent adverse reactions add up to 40 points of strain alongside loss and shock. A healthy villager at 100 pleasure can still find a meeting rewarding. Its effect appears in the inspector even when the total has reached the ceiling. Only dying or death yields 100 suffering and zero pleasure.

**Reading and exploration.** These [fictional effects](public/comfort.js) are tunable game rules. The two halves of the extraversion and openness sliders contribute independently to the first reading of a page. Introversion is the low end of the extraversion scale. A personal record for distance from the well is a separate reward for openness. It builds from actual outward travel. The thresholds, simulated energy, mood points and decay times are design choices for Mindsettlers.

**Codex.** The same game rules and emotional consequences apply whichever controller makes the choice. Each model turn includes the current scores, motivations, concerns, risks and relationships. The model picks its response, so its actions can differ from local trials. The observer’s slider preview changes no score, memory, journal or future decision. It keeps past events fixed, including which memories have already surfaced. **Apply changes** updates the current scores across lives. The original profile remains available. The next model request uses the new scores. Past observations and judgments stay in the record. Lifetime behavior statistics combine periods before and after the edit.

## Attention during discovery

The [attention model](public/learning.js) is a simulation hypothesis. It gives each change a score from 0 to 100. A score of 55 can interrupt an itinerary at a step boundary. Higher extraversion increases sensitivity to messages and offers, agreeableness increases sensitivity to civic and social events, openness increases sensitivity to novelty, and neuroticism amplifies reactions to threats and losses. Conscientiousness tends to sustain an existing plan and increases sensitivity to a mismatch between expected and measured energy. The comparison uses a prior mean from the villager’s own trials.

A new crisis can interrupt travel or rest immediately. A villager may also set a personal threshold or request attention to an event when committing to a plan. The numbers are design choices. They have no clinical or psychometric interpretation. Codex receives the current trait values and personal observations, and chooses its own response. The separate [offline learner](public/learner.js) has authored exploratory weights and updates its choices from measurements. Neither controller has direct access to the other villagers’ private beliefs.

## Reproducible checks

Run `node tools/trait-trials.js 1000` from the project directory. This uses the original reference controller. Each comparison starts a pair of cloned villages with identical supplies, peers, positions and random state. One trait changes from 10 to 90 and the other four stay at 50. The 1,000 pairs use different initial random states. Each percentage counts the first local choice, including the start of a journey. Multiple rows can describe the same decisions.

| Situation and choice | Trait varied | Score 10 | Score 90 |
| --- | --- | ---: | ---: |
| Two equal berry patches, choose the one near a wolf | Neuroticism | 22.1% | 8.0% |
| Start contact with a stranger | Neuroticism | 73.4% | 47.6% |
| Start contact with a prior trading partner | Neuroticism | 75.5% | 70.6% |
| Safe supplies and a stranger, gather food or wood | Extraversion | 38.3% | 53.7% |
| Start contact with a stranger | Extraversion | 46.1% | 73.1% |
| Two equal berry patches, choose the one near a wolf | Extraversion | 7.2% | 23.6% |
| Ingredients for an unknown recipe, explore, discover or invent | Openness | 31.3% | 73.4% |
| Complementary goods, give or share | Agreeableness | 3.7% | 26.7% |
| Complementary goods, steal | Agreeableness | 18.5% | 1.1% |
| Empty pack at 37 energy, gather food | Conscientiousness | 86.5% | 100.0% |

The berry trial separates the appeal of gathering from tolerance of exposure. The wolf starts on alternating sides and is not pursuing the villager. Among just those who chose either patch, the share going near the wolf rose from 26.5% to 38.8% with extraversion. Both groups still favored the safer spot. The 100% in the final row comes from crossing the survival threshold at this particular energy level.

[Memory and feeling tests](tests/personality.test.js) also compare two villagers after identical thefts. With no further incidents, neuroticism 10 produced one recollection in 89 seconds and 90 produced five. The immediate suffering faded by 90 seconds in both cases. Both retained the history of the theft.

These are checks of the programmed tendencies. The effect sizes are deliberate game tuning. They cannot establish how real people or a particular Codex model will behave. In a running village, variation in opportunities, prior events, relationships and survival time can explain apparent differences between villagers. For observations across lives, use **Insights → Traits & behavior** and compare rates per minute alive.
