# Architecture rules
- Keep new workflow tables in the existing shared-file client for standalone; preview uses isolated local extension storage because these features must not introduce external data connections.
- Keep coordinator assignments separate from account roles so teachers retain their existing class and subject access.
- Append administrative actions instead of replacing prior entries so all existing report readers retain the complete chronological history.
- Generate official form templates from uploaded Word body tables, excluding embedded school branding; configured letterhead and footer are the only print identity sources.

- Model swaps as two dated lesson slots and require partner approval before the target-subject coordinator confirms; this preserves reciprocal conflicts and an auditable approval order.
