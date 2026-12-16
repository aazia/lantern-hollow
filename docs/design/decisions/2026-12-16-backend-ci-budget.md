CI is trimmed for a small GitHub Actions budget (about $20/month, Azia): it runs on pull requests and pushes to
main only (no second run for every branch push), a newer push cancels the older run, the browser suites run only
when their inputs change and only after the fast checks pass, and every job has a timeout. A typical PR push
goes from about 34 billed minutes to 2 (docs or cast text), 4 (server code) or 15 (client code).
