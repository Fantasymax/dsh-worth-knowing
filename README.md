English | [中文](README.zh-CN.md)

# Worth Knowing

A quiet side-observer plugin for DeepSeek Harness (DSH): while you work with your coding assistant, it watches recent progress from the sidelines. When it spots something worth knowing that might otherwise be missed, it shows a short, dismissible note above the composer.

It stays out of the main agent's way: it does not inject content into the main agent, register tools, or send messages or perform actions on your behalf.

## Screenshots

The screenshots use the example model (Sample Model) and a fictional order-retry conversation.

A note above the composer:

![A note above the composer](docs/screenshots/en/card.png)

After you select **Discuss in chat**, the note is inserted into the composer for editing; it is not sent automatically:

![Note inserted into the composer after Discuss in chat](docs/screenshots/en/follow-up.png)

The **Observer settings** form on the plugin detail page:

![Observer settings form](docs/screenshots/en/settings.png)

## What it catches

Some issues will not break code immediately while you work with a coding assistant, yet they deserve a pause:

- The assistant says "done" or "verified", but a required check was skipped or the result does not match the claim.
- A high-risk or destructive action happened without your consent, or the work drifted from the original request.
- The code or plan has a specific consequence, risk, or tradeoff the assistant did not mention.
- An unverified guess is stated as fact when the current conversation has no evidence to back it up.

Assistants often do not call out their own blind spots. This plugin uses one extra independent model call as a second pair of eyes. It speaks up only when there is concrete evidence, condensing a full technical analysis into a short note you can scan at a glance.

## How it works

- Notes appear above the composer, one at a time, and can be dismissed at any time.
- Select **Got it** when the topic is understood: it closes the note and remembers that exact note as known for this run, so another session does not repeat it. Select **Dismiss** to close a note without marking it as known.
- Notes stay short by default. When the observer includes helpful background, **Learn more** expands it inside the card without another model call. **Discuss in chat** inserts the short note into the composer as quoted content for a follow-up; it is never sent automatically, and it will not overwrite an existing draft or attachments.
- Notes use the language of your most recent real message, not the interface language.
- The observer only sees completed turns in the current root session: user messages, assistant reply text, tool calls, and tool results. It does not read the assistant's private reasoning or observe subagent sessions.
- Duplicate notes in the same session are deduplicated, exact notes acknowledged as known are also suppressed in later sessions for this run, and new notes do not pile up while an earlier one is still open.

## Strengths

- **Low interruption**: by default it speaks only when it has something to say, and stays silent when there is nothing worth flagging.
- **Independent and out-of-band**: it does not interrupt the main agent, rewrite replies, or inject anything into the main conversation.
- **Better context**: it sees conversation text, tool calls, exit codes, outputs, and diffs at once, not just the final reply.
- **Actionable**: notes can be taken back into the main conversation with one click, and nothing is sent on your behalf.
- **Adjustable cost**: by default it follows the current session model; you can switch to a cheaper or faster model in settings and tune the check interval, rolling hourly budget (default 12 checks per session per hour), context length, output budget, and timeout.
- **Explains on demand**: an optional plain-language explanation rides along with the same observer reply and stays collapsed behind **Learn more** until you want it.
- **Feedback that means something**: **Got it** remembers the exact note across sessions for the current run, while **Dismiss** hides it without claiming you already knew it.
- **Tunable note sensitivity**: keep the balanced default, choose **Low** to hear only clear, serious findings, or choose **High** to surface concrete potential risks, gaps, and tradeoffs more readily. All three levels still require evidence from the conversation and stay silent when there is nothing worth flagging.
- **Configurable out of the box**: edit settings in the form on the DSH plugin detail page. Saved changes take effect immediately without reloading the plugin.
- **Clear privacy boundary**: no telemetry, no conversation or notes saved to disk, and no access to or management of API keys.

## Tradeoffs and limitations

- **Extra cost**: every check is a separate model call, consuming tokens and adding a little latency. By default it checks every 3 eligible turns, with the first eligible turn always checked, and a per-session budget caps it at 12 checks in any rolling hour. Raising `checkEvery` or lowering `maxChecksPerHour` saves tokens.
- **Notes depend on model judgment**: it can produce false positives and miss real issues. It is a reminder tool, not a correctness guarantee. Verify important decisions yourself.
- **No persisted state**: deduplication, known topics, the current note, and the hourly budget live only in the plugin's memory for this run. Notes may reappear after a restart, restore, or fork.
- **Completed root-session turns only**: it does not intercept errors during tool execution and does not watch subagent sessions.
- **One note at a time**: if the composer already contains text or attachments, **Discuss in chat** is refused until you clear the input.
- **No history**: after dismissing the current note, there is no history list, search, or cross-session digest.
- **Depends on preview DSH APIs**: currently requires DSH `^0.3.0-rc.3`; future DSH upgrades may require adaptation.

## Requirements

- DeepSeek Harness `^0.3.0-rc.3`
- npm or pnpm to install dependencies

## Installation

```bash
git clone https://github.com/Fantasymax/dsh-worth-knowing.git
cd dsh-worth-knowing
npm install
```

Then in DSH Desktop:

1. Open **Plugins** → **Add plugin** and select the cloned `dsh-worth-knowing` directory. You can also install it from the plugin manager as a local directory.
2. Make sure the **Worth Knowing** plugin is enabled.
3. Open any root session and chat as usual.

The only runtime dependency is `@deepseek-ai/schemastery` (configuration schema validation).

## Settings

Open **Plugins** → **Worth Knowing** in DSH, then edit the **Observer settings** form on the detail page. Select **Save** and subsequent checks use the new values immediately.

| Setting | Default | Description |
|---|---:|---|
| Check interval (`checkEvery`) | `3` | Check once every N eligible turns, range 1–100. The first eligible turn is always checked; raise this to save tokens. An eligible turn has at least one tool call/result or a substantive assistant reply (at least 40 characters). |
| Hourly check budget (`maxChecksPerHour`) | `12` | Maximum checks per session in any rolling 60-minute window, range 1–120. When the budget is spent, eligible turns are skipped without advancing the check interval; checking resumes when the oldest call leaves the window. This caps cost during fast or long sessions. |
| Transcript budget (`maxChars`) | `8000` | Maximum number of characters from the recent transcript sent to the observer per check, range 1000–100000. Raise it for long logs or large diffs. |
| Output budget (`maxTokens`) | `1536` | Token budget for the observer's reply, range 128–16384. Reasoning models should have at least about 1024. |
| Request timeout (`requestTimeoutMs`) | `60000` | Timeout in milliseconds for one check, range 1000–600000. Raise it for slower models. |
| Model (`provider` / `model`) | Auto | A model dropdown grouped by provider. Choosing a specific model sets both its provider and model. Choosing **Auto (follow the main session)** clears the override and follows the model used by the current session. |
| Note sensitivity (`sensitivity`) | `medium` | How readily the observer raises a note: `low` (quieter) reports only clear, serious findings; `medium` keeps the balanced default behavior; `high` (more proactive) also reports concrete plausible risks, gaps, or tradeoffs supported by the excerpt, while still naming uncertainty and avoiding invented facts, generic cautions, or style comments. |
| Debug logging (`debug`) | `false` | When enabled, writes `debug.log` to the plugin directory for troubleshooting. Leave it off for normal use. |

Notes:

- Check frequency is controlled by `checkEvery` and capped by `maxChecksPerHour`.
- **Got it** and **Dismiss** both close the current card. Only **Got it** adds the exact normalized note to this run's known list; **Dismiss** does not. Exact repeats within one session are always deduplicated.
- **Restore defaults** only resets the draft to the built-in defaults; the values are written to the configuration only after you select **Save**.
- Hovering over a setting shows that field's description below the form.

## Privacy and data

- When a check runs, the plugin sends a recent transcript excerpt via DSH's model invocation capability to the model provider of the current session, or to the provider of the model you selected in settings, to generate the note. The excerpt can include user messages, assistant replies, tool calls, and tool results (not the assistant's private reasoning); its length is bounded by `maxChars`.
- The plugin has no additional server, account, or telemetry. It does not collect or upload data about you outside DSH.
- Note content, transcript excerpts, deduplication state, and known-topic keys are kept only in memory and are not written to disk.
- With `debug=true`, `debug.log` is written to the plugin directory. The log includes diagnostic fields such as session ID, model and provider, token usage, and lengths, plus error stacks that may contain local paths. It does not intentionally write note bodies or transcript excerpts. Review the log before sharing it; you can delete the file after turning debugging off.
- API keys and model-provider credentials are managed by DSH. This plugin does not read, store, or transmit them.

## License

This project is open source under the [MIT License](LICENSE). Copyright (c) 2026 Fantasymax.
