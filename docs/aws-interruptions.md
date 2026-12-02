# AWS reclaim events

AWS warns, about two minutes ahead, when it reclaims a spot instance. It can also recommend a rebalance earlier, when
an instance is at an elevated risk of interruption. zqueue stores one document per event. You can then ask which
instances AWS reclaimed, how often, and which jobs they were running.

This page is the contract between the sender (an EventBridge API destination) and the readers of the index.

## The endpoint

`POST /aws/webhook`

| Item | Value |
|---|---|
| Authentication | `x-api-key`: the value of `aws.webhook.secret`, sent as is. EventBridge cannot compute an HMAC of the body, so this endpoint checks a static api key where the other endpoints check a signature. The comparison is constant-time. |
| Success | `202` with `{ "success": true }`. The event is queued, not yet stored. |
| Wrong or missing key | `401`. This is checked first, so a caller without the key learns nothing about the schema. |
| Event that breaks the schema | `400`. The message names the first field that is wrong, for example `source: expected aws.ec2`. |
| Secret not set | `401` for every event. `aws.webhook.secret` is empty by default. |

The secret has its own key. EventBridge holds it, so it is not the secret of the runners or of the test results.

## The sender

EventBridge delivers the events itself, with no code in between:

1. A **connection** with API key authorization: header name `x-api-key`, value `aws.webhook.secret`.
2. An **API destination** pointing at `https://<zqueue>/aws/webhook`, using that connection.
3. One **rule** on the default event bus of each region that runs spot instances, matching the two detail types
   below, with the API destination as its target. A dead-letter queue on the target keeps the events that zqueue
   could not be reached for.

EventBridge delivers at least once, and the event id is the document id, so a redelivery replaces the stored
document instead of duplicating it. The warning is best effort: an instance can be gone before its event lands.

The Terraform of this chain lives with the runner infrastructure, in
[Jahia/github-actions-runners](https://github.com/Jahia/github-actions-runners).

## The event

The body is the EventBridge envelope, as EventBridge sends it. All values below are made up.

```json
{
  "version": "0",
  "id": "12345678-1234-4123-8123-123456789012",
  "detail-type": "EC2 Spot Instance Interruption Warning",
  "source": "aws.ec2",
  "account": "123456789012",
  "time": "2026-12-02T10:00:00Z",
  "region": "us-east-1",
  "resources": ["arn:aws:ec2:us-east-1b:instance/i-0123456789abcdef0"],
  "detail": {
    "instance-id": "i-0123456789abcdef0",
    "instance-action": "terminate"
  }
}
```

| Field | Rule |
|---|---|
| `id` | Not empty. The EventBridge event id, stable across redeliveries of the same event. |
| `detail-type` | `EC2 Spot Instance Interruption Warning` or `EC2 Instance Rebalance Recommendation`. Another detail-type is refused: widen the EventBridge rule only together with this contract. |
| `source` | Must be `aws.ec2`. |
| `account` | Not empty. The AWS account id. |
| `time` | ISO 8601 with a time and a timezone, as EventBridge sends it, for example `2026-12-02T10:00:00Z`. |
| `region` | Not empty, for example `us-east-1`. |
| `resources` | An array of non-empty strings: the ARN of the instance. |
| `detail.instance-id` | Not empty. The EC2 instance id. |
| `detail.instance-action` | On an interruption warning: not empty, `terminate`, `stop` or `hibernate` today. A rebalance recommendation has no action, and whatever is sent there is stored as `null`. |

A field that is not in this table is dropped, `version` included. The stored document flattens the envelope to
camelCase (`detailType`, `instanceId`, `instanceAction`, `eventTime`) and adds two fields of its own:

| Field | Meaning |
|---|---|
| `id` | The document id: the EventBridge event id. |
| `receivedAt` | When zqueue received the event. |

## Where it is stored

The index is `elasticsearch.dataIndices.awsInterruptions`, `aws_interruptions_` by default. zqueue creates it on the
first event. In OpenSearch Dashboards, use the index pattern `aws_interruptions_*` and the time field `eventTime`.

The least-privilege role of [setup.md](setup.md) must allow the pattern `aws_interruptions_*`. Without it, the first
event fails when zqueue creates the index.

## Joining an interruption to the job it killed

`instanceId` equals `instance.id` of `runner_usage_` ([runner-usage.md](runner-usage.md)), so an interruption joins
the usage reports of the same instance directly. On the current runner stack the runner name ends with the instance
id (`default_i-0123456789abcdef0`), so `gh_events_workflow_job` documents whose
`payload.workflow_job.runner_name` ends with `_<instanceId>` name the jobs that were running when AWS reclaimed the
instance.

A rebalance recommendation is a risk signal, not a reclaim: count reclaims with
`detailType: EC2 Spot Instance Interruption Warning` only.
