# Hallfolio

Hallfolio is a local editor for schematic indoor floor plans. Enter places and connections, compare regular and step-free routes, and see which closed or unrecorded connections prevent a route.

![Desktop route planner with the 54 m step-free route highlighted on the ground floor](docs/screenshots/desktop.png)

[Elevator closure](docs/screenshots/elevator-closure.png) · [Narrow layout](docs/screenshots/narrow.png)

## Run

Install Node.js 24 or newer, clone the repository, and start the loopback server. The editor has no runtime dependencies.

```sh
git clone https://github.com/orivstelq/hallfolio.git
cd hallfolio
npm start
```

Open [http://127.0.0.1:8079](http://127.0.0.1:8079). Set `PORT` to use another local port.

## Plan a route

1. Choose an origin and destination. Step-free routing uses connections explicitly recorded as step-free.
2. Set a minimum clear width if needed. An unrecorded width cannot satisfy a width requirement.
3. Follow the connection sequence. Use a floor button in the route to show a landing on another level.
4. When the destination cannot be reached, inspect the connections that block a mapped path. If the places are disconnected even before constraints are applied, the planner identifies a gap in the mapped plan.

The **Alder Branch Library** sample gives a 54 m step-free route from the main entrance to the reading room. In **Edit plan**, open **West elevator** and enter a closure reason. The step-free route becomes unavailable and the editor names the closure. Allowing steps gives a 49 m route through the north stairs. Clear the closure reason to reopen the elevator.

## Edit or import a plan

Select **Edit plan**, then choose **New plan** or extend the sample. Add floors and place entrances, rooms, or junctions on their schematic grid. Join two places with a corridor, doorway, ramp, stairs, or elevator. Add a measured distance and, when available, the recorded step-free status, clear width, and source note. Distance controls routing independently of the drawing. Closures remain active until cleared by the author.

The current plan saves in browser storage for this origin. If Hallfolio cannot load a saved plan, sample edits stay in the tab. Export JSON to keep those edits. Starting a new plan, loading the sample or importing a valid plan asks before replacing unreadable data. Export JSON before replacing it, using another port or browser, or clearing browser data. Import validates a plan before replacing the current one. The [Birch Community Center example](examples/community-center.json) demonstrates import and width filtering. See the [JSON format](docs/format.md).

## Verification

```sh
npm ci --ignore-scripts
npm test
npx playwright install chromium
npm run test:browser
```

The Node suite checks the closure example and compares constrained shortest path costs and reachability with an independent all-pairs oracle. The Chromium suite authors and imports plans, checks width and closure transitions, evaluates desktop and narrow layouts, and captures working screenshots. Linux CI also checks locked development dependencies with npm audit.

## Scope

Routes are only as current and complete as the plan. The editor uses manually entered topology, clear width, and step-free status. It does not certify legal accessibility, check building geometry, or consult live lift status. Route distances are whole-metre estimates. All links are bidirectional. The editor is for single-building planning and does not provide emergency directions or live navigation.

[Design notes](docs/design.md) · [Security](SECURITY.md) · [MIT license](LICENSE)
