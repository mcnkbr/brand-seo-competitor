# Security

- Don't commit API keys. `.env` is gitignored; only `.env.example` is meant to be shared.
- If a key does get committed, revoke it at the provider first and clean the history afterwards.
- `.competitor/` holds cached provider responses and your discovery lists. Look through it before sharing it.
- The site fetch only talks to public hosts: private, loopback and link-local addresses are refused, every redirect hop is re-checked, and responses are capped at 1 MB.
- To report a vulnerability, use the repository's Security tab ("Report a vulnerability", GitHub private
  reporting) instead of opening a public issue.
