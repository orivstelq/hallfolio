# Security and data handling

The service binds to 127.0.0.1 and requires its expected Host header. It serves a fixed list of static assets over GET and HEAD. It never receives imported documents or writes them to the filesystem. The application has a restrictive content security policy and loads no third-party resources.

The browser uses strict UTF-8 decoding, validates the plan schema and references, and caps file size, record counts, distances and string lengths. Imported text is placed into DOM text nodes and fixed attributes. Plan assets contain no user-supplied scripts or images.

The open plan is stored unencrypted in browser storage. The editor warns if another tab has saved a different plan before its next save. Work on the same plan in one tab and use JSON exports as backups. Treat actual building plans as sensitive operational data and share exports only with the intended recipients.

Report issues privately with a synthetic reproduction. Omit building details and personal information.
