# Error reporting

zqueue can record its own errors into the search engine, next to the events it stores, so a dashboard can follow them over time instead of someone reading container logs after the fact.

The mechanism sits on the application logger: every `Logger.error` of the process, whatever module raised it (a failed queue job, a rejected bulk write, a webhook handler), is also turned into a document and written to a dedicated index. The console output does not change. Reporting is fire-and-forget: when the search engine itself is unreachable, the failure goes to the console only, and never loops back into the reporter.

## Enabling it

Off by default. In `config.yml`:

```yaml
errorReporting:
  enabled: true
  # The dedicated index; the default matches the zqueue_errors* pattern of
  # the zqueue_writer role in docs/setup.md
  index: zqueue_errors
```

A deployment whose `zqueue_writer` role predates this feature must add the `zqueue_errors*` index pattern to the role, or every report fails on `indices:admin/get`. Re-run the role call of [setup.md section 4](setup.md), which now carries the pattern: a `PUT` on `_plugins/_security/api/roles/zqueue_writer` replaces the role wholesale.

## The documents

zqueue creates the index with its mapping on the first report. One document per error:

| Field | Type | Content |
| -- | -- | -- |
| `id` | keyword | A random UUID |
| `timestamp` | date | When the error was logged |
| `context` | keyword | The Nest logger context, such as `RunnerUsageStoreProcessor` |
| `message` | text (+ `message.keyword`) | The logged message |
| `stack` | text | The stack trace, when the call carried one |
| `version` | keyword | The zqueue version, to correlate an error spike with a deployment |

In OpenSearch Dashboards, an index pattern on `zqueue_errors` with `timestamp` as the time field gives the monitoring view: a date histogram of errors, split by `context` or by `message.keyword`.
