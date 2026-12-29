# Aspen Grove privacy policy

_Last updated: December 29, 2026_

Aspen Grove is an open-source mobile loom made by Intrinsic Labs. It has no account, no server of ours and no
analytics. This page says what happens to your data.

## What stays on your device

- **Your trees.** Every conversation, branch, edit, bookmark and raw model response is stored in a database on your
  device. We never receive it.
- **Your API keys.** Keys you enter for OpenRouter, Anthropic or OpenAI are kept in the operating system's secure
  storage (the iOS Keychain or Android's encrypted storage) and are only sent to that provider.
- **Voices.** Read-aloud uses your device's built-in speech voices. The text being read never leaves the device for
  this.

## What leaves your device

Before you add your first provider key, Aspen Grove shows what it sends and to whom, and asks you to agree. Until you
have agreed and added a key, nothing you write goes to OpenRouter, Anthropic or OpenAI. To withdraw your agreement for a
provider, remove its key in Settings → Connections, and Aspen Grove stops sending to it.

When you ask a model for a reply, Aspen Grove sends the conversation it needs (your messages, the path above them and
any system prompt you set) straight to the provider you chose:

- **OpenRouter** (`openrouter.ai`), which routes it to the model you picked;
- **Anthropic** (`api.anthropic.com`) or **OpenAI** (`api.openai.com`), if you connected them directly;
- **LM Studio**, at the address you entered, usually a computer on your own network.

After the first reply in a new tree, it also sends that first exchange to the same provider to get a short title. To
stop that, turn off Auto-Title Conversations in Settings.

That provider's own privacy policy covers what it does with the request:
[OpenRouter](https://openrouter.ai/privacy), [Anthropic](https://www.anthropic.com/legal/privacy),
[OpenAI](https://openai.com/policies/privacy-policy/). Deleting what a provider has kept is done with that provider. Aspen Grove also fetches each provider's
public model list so you can choose a model.

Nothing else is sent. There's no telemetry, no crash reporting, no advertising and no tracking of any kind.

## Files you import or export

Importing or exporting a tree (Open Loom JSON or Markdown) goes through the system file picker or share sheet. The file
goes wherever you send it, and nowhere else.

## Deleting your data

Delete a tree in the app to remove it. Uninstalling Aspen Grove removes your trees and settings from your device. Your
keys can be removed in Settings → Connections at any time. On iPhone, do that before uninstalling, because iOS can keep
Keychain items after an app is deleted.

## Children

Aspen Grove isn't directed at children under 13, and we collect nothing from anyone.

## Changes and contact

Changes to this policy are made in this file, in the public repository, so its history is the record:
[github.com/intrinsic-labs/aspen-grove](https://github.com/intrinsic-labs/aspen-grove/blob/main/PRIVACY.md). For
questions, open an issue at [github.com/intrinsic-labs/aspen-grove/issues](https://github.com/intrinsic-labs/aspen-grove/issues).
