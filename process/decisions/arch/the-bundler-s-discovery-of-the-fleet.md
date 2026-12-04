### Subject: The bundler's discovery of the fleet
Decision: discovering the whole fleet (listing the top folders, reading each `fleet-member.json`, and its computed `import()` of members) moves from `bundler`'s `bio-plane/scripts/fleet-bundle.mjs` to `release`, which builds the fleet after every member. `bundler` keeps "build the member at this folder", with the path handed in by the member's own build, so its uses of a caller's path reach only that caller's folder. Bundler R1 is reworded to say so; nothing the product does changes.
Why: `bundler` comes early in the order and its discovery reaches seven later members by path (lane research 24, measured in runs); `release`, after them all, is where the whole fleet is known.
Decided: 24 Nov 2026.

