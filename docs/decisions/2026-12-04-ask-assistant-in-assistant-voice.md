# Ask assistant: a header button that shows a message in the assistant's voice

Status: decided 2026-12-04 · revisit when Bram's `say` doorway changes shape

**Question:** With Studio as the main show in Bram's window
(`launch.appFirst`), Bram's agent pane starts hidden. How does the user
summon the assistant from the editor, and with whose words?

**Decision:** A header button, **Ask assistant**. It calls Bram's
`BramDoorway.say("ask")`, which brings the pane forward showing
`docs/ask-message.md` *in the assistant's voice*, above an empty message
box. Nothing is sent; the user writes their own question. Jon: "this ask
assistant message should show up as the agent's words."

**Evidence:**

- Bram `57f040ff` ("A page can show a message in the assistant's voice:
  BramDoorway.say") added the doorway, and made `messages` a team key in
  `.bram.json`.
- Studio `d2e755a` added the button, `messages.ask` and
  `docs/ask-message.md`. If Bram doesn't answer, `window.studioSay` in
  `index.html` copies a question opener to the clipboard instead.
- It works: Bram's trace at 2026-12-05T06:49:33Z has
  `[doorway] op=say message=ask raised=true`, and Studio logged
  `podcast-page: ask-say outcome="ok"`. Bram tells the agent what the user
  was shown, with the user's reply.
- The path there is in the item `studio-ask-assistant-button`
  (`.bram/worklist-history/`).

**Alternatives:**

- **Stage a prompt in the user's message box, with page data.** This was
  the first version, through `components/AskAgent.xmlui`. The raw page-data
  line made the staged text unreadable ("Makes no sense").
- **Stage a plain opener in the user's box.** The words were the
  assistant's offer of help, but they sat in the box as if the user had
  written them.
- **A stopgap that has the user ask and the agent answer with the offer**
  (`docs/ask.md`). Dropped once Bram agreed to build `say`: "We won't be
  needing the stopgap. I'm gonna have Bram implement this."
- **No button.** The top bar's **bram** button brings the pane back, but
  says nothing about what the assistant can do.

`AskAgent` remains for the annotate prompts, where staging the user's
words is right. Don't route this button back through it.

**Revisit when:** Bram's `say` doorway changes shape, or users want the
assistant to start the conversation itself.
