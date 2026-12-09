# State machine

```
create (tools/call) → working
working → input_required | cancelled
input_required --tasks/update--> working
working → completed | cancelled
```

`completed`, `cancelled`, and `failed` are terminal. This lab does not persist tasks across process restarts.
