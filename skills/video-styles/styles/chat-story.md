# 6. Chat story

Base id: `video-styles/chat-story`

## Choose it when

The story is between two people: a client and a freelancer, a friend's advice, an argument, a before and after. Works with no camera at all (their voice reads the messages) or as cutaways and notifications inside a talking head. Not for lessons or lists.

## Look

Night-time phone: a deep ground with coloured light, white messages from the other side, their own in the accent with a keyboard that types them. The last message is huge and gets a reaction. All names and messages are invented or theirs; never a real person's chat.

## Captions

`word-highlight` for the camera parts. None over a chat scene: the messages are the text, and captions would cover them. So build captions from a copy of `words.json` without the words said during chat scenes:

```
RUN captions build <project>/words-camera.json --style word-highlight --project <project>
```

## Pace

- One message per spoken line, 0.8 to 2 seconds apart. Short: 2 to 6 words, 8 messages at most per scene.
- Hook: the first message is a question or a problem. Payoff: the last one, marked `كبير`.
- Over 8 messages, make a second chat scene that starts where the first ends.
- Hold the punchline at least 1.2 seconds.

## Scenes and tools

| Need | Command |
| --- | --- |
| The conversation (fills the frame) | `RUN scene add chat --project <dir> --at "first words" --until "last words" --set name="كريم المونتير" --set "messages=أنا: الفيديو خلص؟ @الفيديو خلص \| هو: لسه! = كبير صدمة @لسه"` |
| Something is mentioned on camera | `RUN scene add notification --project <dir> --at "said words" --set app="البنك" --set icon=money --set "items=تحويل وصلك = 2500 جنيه"` |

Type a plain `|` between items (it is escaped above only for the table).

**chat items:** `أنا: ...` is their side, `هو: ...` (any other name) the other. After `=`: `كبير` for the punchline, and one reaction of `قلب` `ضحك` `صدمة` `نار`. `@words` is when it lands, copied from `words.json`. A message of `صوت 0:14` is a silent voice-note bubble; `صورة` shows `--set photo=<cut-out or file>`. `--set day="النهارده 2:47"` adds a time chip. A message cannot contain `|` or `=`.

**notification:** `عنوان = التفاصيل`, up to 3, each with its own `@words`; they stack. `icon` is `message` `money` `mail` `bell` `calendar` `heart` `video`. It sits under the chin; `--set place=high` only when the face is low in the frame. On wide video `--set side=left` or `right`, away from the face.

## Sound

`RUN sound place <project>/shot-cues.json --project <project>`: a pop on each message. No music unless they ask.

## Never

- A real app's name, logo or colours, or a screenshot made to pass as proof.
- A quote put in a real person's mouth, or money and results they did not say.
- Long messages. Cut words until each fits one or two lines.
- Captions over the chat.

## Order of work

1. Write the chat with them as a list: who, what, which spoken words. Get a yes.
2. `RUN captions listen`, correct `words.json`.
3. `RUN scene add ...` for each scene; fix times with `--at` and `--until` (same `--id` replaces).
4. Captions for the camera parts only, if any.
5. Sound, `RUN hyperframes check --json`, a snapshot at the end of every chat, then review.
