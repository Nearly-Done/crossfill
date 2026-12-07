# Security policy

## Supported versions

Security fixes go into the latest release. While crossfill is 0.x, only the newest minor version gets fixes.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability** ([direct link](https://github.com/Nearly-Done/crossfill/security/advisories/new)). If you cannot use GitHub, email [hello@nearlydone.tech](mailto:hello@nearlydone.tech) instead. Do not open a public issue.

Include what you found, how to reproduce it (the template, seed, options and input that trigger it), and the impact you expect. We aim to acknowledge reports within a week and will keep you updated until a fix is released. With your permission, we credit reporters in the advisory.

## Scope

crossfill is a pure computation library with no network, file system or dependency surface. The most likely issues are inputs that make it use excessive memory or run far beyond its work-unit budget. Untrusted word lists and templates should still be size-limited by the caller.
