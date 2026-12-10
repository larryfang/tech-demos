# Digest format

```
sha256: + 64 lowercase hex characters
```

Example (illustrative, not a real hash):

```
sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
```

`size` is the length of the same bytes the digest covers. A truncated or UTF-16 re-encoded copy fails even if the text “looks the same”.
