# Design

Hallfolio is for facilities staff and route planners drafting indoor directions. A plan describes the places, connections and closures that a planner knows. A visitor can compare a regular route with one that uses only connections recorded as step-free, optionally requiring a minimum measured clear width.

## Research

- IndoorGML separates a navigable topology from the geometry that illustrates it. A map drawing in Hallfolio does not create a route by itself. [OGC IndoorGML 1.1](https://docs.ogc.org/is/19-011r4/19-011r4.html)
- Indoor mapping assigns room and corridor features to levels, with landings representing points where stairs and elevators meet other paths. Hallfolio uses explicit places on each floor and connections between them. [OpenStreetMap Simple Indoor Tagging](https://wiki.openstreetmap.org/wiki/Simple_Indoor_Tagging)
- GTFS Pathways records the physical mode of a connection and keeps data such as pathway width and traversal time separate. Hallfolio records clear width and estimated distance independently of the drawing. [GTFS Schedule reference](https://gtfs.org/documentation/schedule/reference/#pathwaystxt)
- Dijkstra's algorithm finds minimum total cost in a graph with nonnegative edge weights. Hallfolio filters by policy before optimizing and uses integer distances for repeatable comparisons. [NetworkX shortest paths](https://networkx.org/documentation/stable/reference/algorithms/shortest_paths.html)

## Model and workflow

Draw a plan by naming floors, placing entrances, rooms and junctions, and joining the places with corridors, doorways, ramps, stairs and elevators. Stairs and elevators connect floors. Ramps can be on one floor or connect floors. Each bidirectional connection stores a distance in whole metres, a step-free status, optional clear width, and an optional local closure reason. A connection can also carry a source note such as a survey reference. Recorded status and measurements come from the plan author. Unrecorded status and width are unknown.

The map uses a schematic coordinate grid. Coordinates never change costs, width or step-free status. Places associate with one floor. References, dimensions, enum values, string sizes and allocation limits are checked before a document enters the editor. A new document starts with one editable floor. Versioned JSON supports portable plans and browser storage saves the current validated document.

## Routing and explanations

An open connection is eligible if it meets every active constraint. Step-free mode excludes stairs, connections recorded with steps, and unrecorded step-free status. A minimum width excludes unknown or below-threshold clear widths. Closures are always excluded.

Minimum-distance routing uses array-based Dijkstra over a small graph. Each iteration selects the next minimum unsettled vertex and relaxes its incident edges. ID-sorted traversal and strict cost updates give a repeatable result. The accepted graph search either returns a path whose every connection meets the policy or exhausts the set reachable from the origin.

When no admissible route exists, a second search over the mapped topology first minimizes the number of connections that violate the selected access constraints, then the number of rejected connections, then distance. It returns a witness and lists the specific rejected connections with all applicable reasons. The witness is a diagnostic example. Its segments remain unavailable. If the second search cannot reach the destination, the map itself is disconnected.

## Acceptance evidence

The synthetic Alder Library plan has an elevator and stairs between two floors. In step-free mode the elevator gives the 54 m route from the entrance to the reading room. Closing the elevator makes that route unavailable, and the explanation names the closure. A 49 m route via stairs remains available when steps are allowed. Unit tests compare routing costs with independent Floyd–Warshall results on generated graphs, and verify that every returned route obeys the policy. Browser checks cover edits on desktop and mobile, import and export, and closure explanations.
