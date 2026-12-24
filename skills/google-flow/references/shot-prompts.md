# Writing a shot prompt

English, one continuous shot, one camera move. Order:

**subject and action → shot size and camera → place → visual style → light → sound**

The person asks «عايز لقطة لمطعم». Settle what the script needs at that second, then write:

> Still: A small busy Egyptian restaurant at night, a waiter setting a plate of grilled kofta on a wooden table in the foreground, warm hanging bulbs, shallow depth of field, photorealistic, vertical frame with empty space in the lower third.

> Motion, from that still: The waiter lowers the plate onto the table and draws his hand back. Slow push-in toward the plate. Steam rises. Restaurant murmur and cutlery, no music, no speech.

## Rules that save credits

- One clear action with a start and an end. "Walking around" turns into aimless fidgeting.
- Name the camera: static locked-off, slow push-in, orbit, crane up, handheld.
- Never name a thing you do not want, not even to forbid it: "no phone" tends to draw a phone.
- Weak in video: hands passing objects, things thrown or falling, pouring, crowds reacting, confetti and splashes, vehicles turning, a product flipped over. Choose an action without them.
- Keep the lower third quiet for captions on vertical video.
- Ask for no readable signs. Arabic text in particular comes out broken.
- Flow forgets: describe a recurring person or product in full every time.
- A spoken line goes in quotes at the second it is said, and only for invented characters, never to fake a real person.
- A new place named partway through a shot comes back as a jump cut. Name it from the first second, or make two shots.

## Ready-made moves

`flow_techniques` lists camera, product and transition phrases. Pass one `id` as a scene's `technique`. Two camera instructions in one shot fight each other.

## Between two pictures

Draw the first and last still (free), then send both as `first_frame` and `last_frame`: good for a before and after, or a controlled transition.

## Length

Count the words the voice says over the shot at about 2.5 a second, and ask for no more seconds than that needs. Four to six seconds is usually enough for a cutaway, and costs less.
