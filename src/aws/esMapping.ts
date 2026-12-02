// Readers join an interruption to the job it killed through instanceId, which
// equals instance.id of runner_usage_, so every identifier is a keyword (an
// analyzed text field would split them into tokens).
const yaml = `
_source:
  enabled: true
properties:
  id:
    type: keyword
  detailType:
    type: keyword
  account:
    type: keyword
  region:
    type: keyword
  resources:
    type: keyword
  instanceId:
    type: keyword
  instanceAction:
    type: keyword
  eventTime:
    type: date
  receivedAt:
    type: date
`;
export default yaml;
