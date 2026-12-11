# Hallfolio JSON version 1

Import and export use UTF-8 JSON. The file limit is 1,000,000 bytes. A plan has a version, a title, a nonempty ordered array of floors, and arrays of places and connections.

| Record | Required fields | Limits |
| --- | --- | --- |
| Plan | `version` (1), `title`, `floors`, `places`, `connections` | 96-character title, 1–16 floors, 400 places, 1,200 connections |
| Floor | `id`, `name` | 48-character name |
| Place | `id`, `name`, `floor` ID, `kind`, `x`, `y` | 80-character name, integer x from 0 to 100, integer y from 0 to 64 |
| Connection | `id`, `name`, `from` place ID, `to` place ID, `kind`, `metres` | 80-character name, whole-metre distance from 1 to 5,000 |

IDs are globally unique within the plan and use one to 64 lowercase letters, digits, and hyphens, starting with a letter or digit. Text lengths count UTF-16 code units. C0 control characters and DEL are rejected in descriptions. Leading and trailing whitespace in names and notes is trimmed.

Place kinds are `entrance`, `room`, and `junction`. Connection kinds are `corridor`, `doorway`, `ramp`, `elevator`, and `stairs`. Corridors and doorways stay on one floor. Elevators and stairs join different floors. A ramp can do either. All connections join distinct places and work in both directions. Parallel connections are allowed.

The following connection fields are optional:

- `stepFree` is `yes`, `no`, or `unknown`. Omission means `unknown`. A stair connection cannot be marked `yes`.
- `widthCm` is the minimum measured clear width for the full connection as an integer from 10 to 2,000 cm. Omission or `null` means unknown.
- `closure` is a reason of up to 140 characters. Omission or an empty string means open.
- `source` is a source or survey note of up to 140 characters.

The importer reads the fields defined here and ignores other properties. Optional fields are written explicitly on export. Geometry illustrates topology. A line crossing does not add a junction, and an adjacent or overlapping pair of shapes does not create a connection.

[Example JSON](../examples/community-center.json)
