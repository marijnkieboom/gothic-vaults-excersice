# Geometry of a Gothic Vault

An interactive Three.js study of a rib-vault bay, inspired by Cologne Cathedral. The default transverse arch and cross-ridge bow are a visual approximation of the upper nave in a transverse section. That view supports a comparison of crown levels and the cross-ridge silhouette, but does not establish the clerestory profile along the nave. The model is not a survey or historical reconstruction.

```sh
npm install
npm run dev
```

Open the URL Vite prints. `npm test` checks the model geometry; `npm run build` creates a static site in `dist/`.

## Try this

1. Turn off **Webs** in the **Interior** view to isolate the arches. Change the diagonal rise: the two diagonal ribs move together at the boss, but the transverse crowns stay put.
2. Turn **Webs** back on. In the **Above** view, watch the webs join the new central crown to the same perimeter.
3. Switch to **Clerestory** and adjust **Clerestory / formeret rise**. The coral profile is both the head of the glazed opening and the wall-side boundary of the web, so the two move together.
4. Compare **True scale** (actual elevations, with arch centers aligned for overlay) and **Normalized** (same displayed span, rise and springing). The latter isolates profile shape from size, offset and perspective.
5. Choose an **Arch to tune** and move **Start narrowing at**. Each profile remembers its own setting. A setting of 30% adds a vertical lead-in over the first 30% of the rise without changing the span, springing or crown elevation.

6. Switch to **Above** and adjust **Ridge bow**. Four web ridges meet at the boss: two run across the nave from the formeret crowns, and two run along the nave from the transverse crowns. The slider sets how far each ridge's midpoint rises above a straight line joining its ends. It does not move any of the ribs.

7. Set **Number of bays** to repeat the same vault along the nave. Adjacent bays share a transverse arch and its piers. Choose **Below** to look straight up from floor level, or orbit freely underneath.

## Code layout

- `geometry.js` is the calculator: arch profiles, rib centerlines, web surfaces and indexed samples, and bay layout. It exports plain data and runs in Node without Three.js or a DOM. `geometry.test.js` tests this module directly.
- `scene.js` renders that data with Three.js; `elevation.js` draws the SVG comparison. `presentation.js` holds the shared labels and colors.
- `main.js` wires the controls to both views.

## What is constrained?

Span, rise and springing do not uniquely specify an arbitrary arch. This model uses symmetric two-centered circular profiles with centers on the springing line, so a half-span `a` and rise `h` give the radius `R = (a² + h²)/(2a)`. The radius can differ from one rib to another. This circular construction describes the zero-lead-in profile. For nonzero lead-in, the model compresses that curve vertically into the remaining rise. The result is an illustrative profile, not another circular arch. Where ribs have different takeoff heights at a shared corner, the web follows the vertical interval between them.

Here the plan and shared corner elevations fix the rib springings. The two crossing diagonals share a central crown; the transverse ribs and formerets have their own crowns at the bay perimeter. Each web interpolates the three ribs bounding one sector. The clerestory fills one wall bay up to the formeret. Its head and the wall-side web edge use the same span, springing and rise; the sill and mullions sit below that profile. This is a demonstration of geometric compatibility, not a claim that this interpolation or a single design rule governed medieval vaulting; it does not model masonry thickness, loads, or construction sequencing.
