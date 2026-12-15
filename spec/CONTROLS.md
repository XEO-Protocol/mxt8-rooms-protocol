# Familiar controls for independent worlds

[Try the optional Avatar SDK integration](AVATAR-SDK.md) with the two local preview checkouts.

**Optional draft · `org.mxt8.controls` major 1.** A visitor should be able to walk from an exhibition to an arcade and still know how to move, look, interact and leave. Creators keep their own engines, physics and game actions. A shop can skip jumping. A driving game can add steering and braking. A world with only a link or its own controls still connects.

Advertise the profile only for a world that implements it. Add this entry to the existing `capabilities` array, as in the [game template](../examples/game-world.json).

```json
{ "id": "org.mxt8.controls", "major": 1, "required": false }
```

A client that ignores this entry can use the ordinary HTTPS door. The descriptor contains no bindings, URLs for scripts, input samples, hardware identifiers or user settings. The host chooses its own local adapter. The [reference modules](../controls/) run without Three.js or an account.

## Defaults

| Intent | Xbox | PlayStation labels | Keyboard and mouse | Touch suggestion |
| --- | --- | --- | --- | --- |
| Walk or strafe | Left stick or D-pad | Same | W A S D | Left side |
| Look | Right stick | Same | Drag | Right side |
| Jump in open space | A | Cross | Space | Context button |
| Use the visible target | A | Cross | E | Same button, named action |
| Select in a menu | A | Cross | Enter or native selection | Tap item |
| Back, cancel, stop guidance | B | Circle | Escape | Back or Let go |
| Departures | Y | Triangle | P | Door control |
| Collection where supported | X | Square | I | Collection control |
| Controls | Menu | Options | M | Controls |
| Sprint where supported | Click L3 to toggle or hold RT / LB | L3 or R2 / L1 | Hold Shift | Optional hold control |

The same **actions** may be mapped to accessible switches, a controller with a different layout, or a host's own spatial input. Provide a keyboard or touch path when controller input is unavailable. Show just the supported actions. Explain changed controls at entry, show the full set on request and keep Back and an ordinary exit reachable. A change to vehicle controls must end when the visitor gets out. A guided visitor keeps their own view, can release immediately and personally approves each destination.

## What one press does

Offer one visible primary action. Use a new target ID whenever a door, destination revision, session, or action changes. A host should hit-test in its own world each frame and again on use.

| Current context in priority order | Prompt | One fresh press |
| --- | --- | --- |
| Suspended, disconnected or in transit | No world action | Clear movement. Keep a safe stop available. |
| Menu owns focus | Select | Operate only the focused control. |
| A nearby visible target under the aim point | Its verb, such as Examine | Request the indicated local interaction. |
| Facing a reachable closed door | Choose destination | Open that door's chooser. |
| That door is opening, blocked, unsafe or expired | Opening… or Unavailable | Wait for a new press. |
| Ready paired door with a safe landing | Walk through | Recheck the same opening and admission before crossing. |
| Ready external door | Review destination | Show or focus the named HTTPS link. Visiting is a separate deliberate action. |
| Far away, facing elsewhere or behind a wall | Jump if supported and grounded | Make one short jump. |

The target must be within reach, in the direction of view and unobstructed. A wall obscures the target. A clearly visible locked gate is an unavailable target. Keep the prompt stable around the range boundary. If the prompt changes during a press, cancel it. Holding a button across opening, expiry, return, focus changes or a remap cannot trigger another action. Consume a press at most once. Keep the ordinary walk-through path accessible without jumping.

For a jump, check the floor, headroom and swept path. Respect the same walls while sprinting. Do not jump twice in mid-air. The [studio](../examples/animated-portals/app.mjs) applies a short vertical camera offset on a clear lane, keeps its floor pose for collision, waits until landing to cross and uses a separate assisted walk button. A game with stairs or moving platforms must use its own movement solver.

## Integrate the reference

1. Copy [profile.mjs](../controls/profile.mjs) and [input.mjs](../controls/input.mjs) together at a reviewed revision with the [MIT notice](../LICENSE). Read [the browser adapter](../examples/animated-portals/controls.mjs) for DOM focus, pointer capture, menu navigation, hints and editing.
2. Use the standard gamepad mapping or an explicitly supported host adapter. Read one selected controller per visitor. Feed an empty sample first and allow the controller to return to neutral. Call `reset()` on blur, sleep, disconnect and changes of control context. Stop movement and clear latched sprint. Leave text entry and native keyboard navigation alone.
3. Feed the movement vector, look vector and sprint state to local movement. The move vector uses positive X right and negative Y forward. Before inversion, look uses positive X right and positive Y down. Both vectors have radial dead zones on the sticks. Scale look by elapsed time. The sample reports edges separately in `presses`.
4. Paint the prompt from `primary` and call `activate` against the latest context on a fresh input. Dispatch by the returned action and target ID. Keep untrusted descriptor data out of the dispatch table.

```js
import { profile, binding, changedBindings } from './controls/profile.mjs';
import { createInput, primary, activate } from './controls/input.mjs';

const world = { pad: { departures: 5 } };       // This game uses RB.
const visitor = { invertY: true, pad: { primary: 2 } };
const settings = profile(world, visitor);
const changes = changedBindings(settings);      // List affected actions.
const reader = createInput(settings);
const button = binding(settings, 'pad', 'primary'); // X after the swap

// In your frame loop, keep the prompt the visitor actually saw.
let shown;
function frame(input, readContext, paint, requestAction) {
  const controls = reader.sample(input);
  for (const edge of controls.presses) {
    const chosen = activate(shown, readContext(), edge);
    if (chosen) { requestAction(chosen); break; }
    // Handle Back, Departures, Collection and Controls separately.
  }
  shown = primary(readContext());
  paint(button, shown);
  return controls;
}
```

For example, `readContext()` can return the following data after the host checks access, visibility and reach. `state` can be `object`, `closed`, `opening`, `ready`, `link` or `blocked`. A string `menu` names the selected item. Use `canJump: false` to disable free jumping.

```json
{ "grounded": true, "target": { "id": "entrance-8", "distance": 1.5, "reach": 2.4,
  "facing": true, "visible": true, "state": "ready" } }
```

## Preferences and privacy

Apply shared defaults first, the operator's local mapping second and the visitor's explicit choices last. Use patches with `profile(world, visitor)`. Swapping a button keeps the displaced action reachable. Reject duplicate button assignments in one patch. Show labels for the effective mapping. Keep native menu and emergency exit controls reachable. Games may layer additional local actions on unused inputs or in a clearly labelled mode.

`JSON.stringify(settings)` produces a data-only `mxt8-controls/1` preference file. `parseProfile(text)` accepts up to 4096 UTF-8 bytes with this version and the supported fields in [defaults](../controls/profile.mjs). Unknown fields, ambiguous keys, invalid bindings and out-of-range settings fail. Import only after a visitor selects the file, previews changes and confirms. Reset is always available. A local save and sharing with another operator are separate choices. No automatic transfer occurs. Keep these preferences out of visit grants, public links, party messages and analytics.

The example supports Xbox and PlayStation button labels, stick and touch-side swap, invert Y, look speed (0.25–3), dead zone (0–0.5), sprint style, reduced motion, and keyboard and pad rebinding. Browser storage is opt-in. The host honours system reduced motion as well. The profile reserves a vibration preference, default off. The example sends no haptics and has no inventory. Touch uses movement, look, a contextual action and visible controls.

## Try it

Run `npm ci --ignore-scripts` then `npm run portals`. Open [the studios](http://127.0.0.1:4180/examples/animated-portals/). Focus the preview and move a stick. Look for **A · Jump**, approach the door and choose a destination. Keep A held during opening. Release it and press again to walk through. The same countdown runs in both directions. Turn away to jump. Try Controls, remap A and verify the prompt, then unplug the pad and use the keyboard. On a computer attached to a TV, pair the controller to the computer running the world.

Run `node --test test/controls.test.mjs` and `node --test test/browser/controls.test.mjs`. Chrome tests use synthetic inputs. Repeat on real devices before claiming support for a particular controller, phone, headset or TV.
