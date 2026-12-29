# Store listing (App Store, TestFlight and Google Play)

The text and answers both stores ask for, kept here so each build ships the same thing. The privacy policy is
[`PRIVACY.md`](../../PRIVACY.md); link its GitHub URL:
`https://github.com/intrinsic-labs/aspen-grove/blob/main/PRIVACY.md`.

## Name and short text

- **Name:** Aspen Grove
- **App Store subtitle (≤ 30 characters):** A loom for language models
- **Google Play short description (≤ 80 characters):** A loom for getting to know language models.
- **App Store keywords (≤ 100 characters):** `loom,LLM,AI,branching,continuations,OpenRouter,LM Studio,Claude,GPT,prompt,tree,open source`
- **Category:** Productivity on the App Store (no "Education/Reference" fit is better); Tools on Google Play.
- **Support URL:** `https://github.com/intrinsic-labs/aspen-grove/issues`
- **Marketing URL:** `https://github.com/intrinsic-labs/aspen-grove`

## Description

> Aspen Grove treats a conversation with a language model as a tree you can explore, not a thread you scroll.
>
> Branch from any message. Draw several continuations at once and set them side by side. Edit a reply and carry on
> from your version, while the original stays. Bookmark the moments worth keeping, and let a character voice read
> a reply aloud.
>
> A chat app shows you one answer. A loom shows you the space of answers the model could have given, and lets you
> walk around in it. It's closer to getting to know a person than to using a productivity tool.
>
> Bring your own key: connect OpenRouter, Anthropic or OpenAI, or a local model server through LM Studio. Your trees
> and keys stay on your device. There's no account, no server of ours and no tracking.
>
> Every model reply is stored raw and hash-chained to the messages before it, so you can check that nothing was
> altered. Trees import and export as Open Loom files, so your work is never locked in.
>
> Aspen Grove is open source under the Apache 2.0 license.

## TestFlight beta information

- **What to test:** Start a tree, connect a provider, branch a reply, draw several continuations at once, and edit
  one. Tell us where it felt slow or confusing.
- **Beta app description:** the Description above.
- **Sign-in required:** No. A reviewer needs an API key to get model replies; give App Review a demo OpenRouter key with
  a small credit limit, or explain that LM Studio is the keyless path. (Asher's call: a reviewer key costs a little.)

## App Review notes

Paste into Notes for Review, with the demo key in place of the bracket:

> Aspen Grove is a client for language models the user connects with their own key. It has no account and no server of
> ours. To get replies, open Settings → Connections → OpenRouter, choose Edit OpenRouter API Key and paste: [demo key].
> Then start a tree from the Home screen and send a message. Long-press a reply to draw more continuations and to branch.
>
> LM Studio is optional: it connects to a model server on the user's own computer over the local network, so the app
> asks for local network access only when it's used.

## Age rating answers

No violence, sexual content, gambling, drugs, horror or profanity in the app itself. **Unrestricted web access: no.**
**User-generated content: yes, but private and on-device only, with no sharing between users.** Model output is
third-party generated text the user requests. On Google Play's questionnaire this is the "AI-generated content" item;
answer that the app generates text with AI models the user chooses.

## Google Play Data safety answers

- **What the app does:** nothing reaches Intrinsic Labs. The text of a conversation goes from the device straight to
  the AI provider the user configured, with the user's own key, when they ask for a reply.
- **What to declare:** Google counts data the app sends off the device as collected, even when it goes to a third
  party, and data sent to a third party at the user's own request as exempt from "sharing". So the conservative,
  truthful answer is: **Messages → Other in-app messages: collected, not shared; processed ephemerally: no (the
  provider may keep it under its own policy); required, because a reply needs it; purpose: App functionality.**
  Nothing else (no identifiers, location, contacts, diagnostics or app activity).
- **Is data encrypted in transit?** Yes (HTTPS to every hosted provider; LM Studio on a local network is the user's
  own server).
- **Can users request deletion?** Yes: deleting a tree or uninstalling removes it; nothing is held off the device.

## Screenshots

Take them from the simulators with the mock provider (`scripts/mock-llm-server`) so no real key appears: Home, a tree
with inline branches, the parallel continuation rail mid-stream, the edit-as-branch result, and Settings → Connections.
Sizes: iPhone 6.9" (1320 × 2868) for the App Store; any phone size for Play (at least 2, 16:9 or 9:16).
