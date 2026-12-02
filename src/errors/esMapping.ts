// Dashboards aggregate by context and by message, so both carry a keyword
// form; the stack is only ever displayed, so it stays text-only.
const yaml = `
_source:
  enabled: true
properties:
  id:
    type: keyword
  timestamp:
    type: date
  context:
    type: keyword
  message:
    type: text
    fields:
      keyword:
        type: keyword
        ignore_above: 512
  stack:
    type: text
  version:
    type: keyword
`;
export default yaml;
