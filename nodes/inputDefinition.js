module.exports = function inputDefinition(type, category, label, description, fields, compile, ports = {}) {
  const inputs = ports.inputs || [];
  const outputs = ports.outputs || ['out'];
  return {type, category, label, description, inputs, outputs, fields,
    kind: !outputs.length ? 'sink' : inputs.length ? 'processor' : 'source',
    configFields: Object.keys(fields), component:'InputMachine', compile, compileMulti:null,
    defaults:Object.fromEntries(Object.entries(fields).map(([key,field])=>[key,field.default]))};
};
