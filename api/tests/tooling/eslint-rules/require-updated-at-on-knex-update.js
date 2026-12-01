const DEFAULT_COLUMNS = ['updatedAt', 'updated_at'];
const TABLE_METHODS = new Set(['table', 'from', 'into']);
const NON_KNEX_ROOTS = new Set([
  'createHash',
  'createHmac',
  'createCipheriv',
  'createDecipheriv',
  'createSign',
  'createVerify',
]);

const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require knex `.update()` calls to also set the `updatedAt` column',
    },
    schema: [
      {
        type: 'object',
        properties: {
          columns: { type: 'array', items: { type: 'string' }, uniqueItems: true },
          alternativeColumns: { type: 'array', items: { type: 'string' }, uniqueItems: true },
          ignoredTables: { type: 'array', items: { type: 'string' }, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      missingUpdatedAt:
        'Knex update on "{{table}}" does not set {{columns}}. Add it, or add the table to `ignoredTables` if it has no such column.',
    },
  },

  create(context) {
    const options = context.options[0] ?? {};
    const columns = options.columns ?? DEFAULT_COLUMNS;
    // Columns that already record the date of the change (e.g. archivedAt): setting one of them is enough
    const acceptedColumns = [...columns, ...(options.alternativeColumns ?? [])];
    const ignoredTables = new Set(options.ignoredTables ?? []);

    return {
      CallExpression(node) {
        if (!isUpdateCall(node)) return;

        const chain = collectChain(node.callee.object);
        if (!chain) return;

        const table = findTableName(chain, context.sourceCode, node);
        if (table && ignoredTables.has(table)) return;

        const [firstArgument] = node.arguments;
        if (!firstArgument) return;

        if (isSettingAcceptedColumn(firstArgument, acceptedColumns)) return;

        context.report({
          node,
          messageId: 'missingUpdatedAt',
          data: { table: table ?? '<unknown table>', columns: columns.map((column) => `"${column}"`).join(' or ') },
        });
      },
    };
  },
};

function isUpdateCall(node) {
  return (
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier' &&
    node.callee.property.name === 'update'
  );
}

/**
 * Walks down `a(...).b(...).c(...)` and returns the list of calls, root first.
 * Returns null when the receiver of `.update` is not a knex query builder chain
 * (e.g. `repository.update(...)` or `hash.update(...)`).
 */
function collectChain(expression) {
  const calls = [];
  let current = expression;

  while (current.type === 'CallExpression') {
    calls.unshift(current);
    if (current.callee.type !== 'MemberExpression') break;
    const receiver = current.callee.object;
    if (receiver.type !== 'CallExpression') break;
    current = receiver;
  }

  if (calls.length === 0) return null;

  const [root] = calls;
  const rootName = calleeName(root.callee);
  if (NON_KNEX_ROOTS.has(rootName)) return null;

  const isKnexRootCall = root.callee.type === 'Identifier' && root.arguments.length > 0;
  const hasTableMethod = calls.some(
    (call) => call.callee.type === 'MemberExpression' && TABLE_METHODS.has(calleeName(call.callee)),
  );

  return isKnexRootCall || hasTableMethod ? calls : null;
}

function calleeName(callee) {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name;
  }
  return null;
}

function findTableName(calls, sourceCode, node) {
  // `.table()`, `.from()` and `.into()` win over the root call, as in `knex('id').from('users')`
  const tableMethodCalls = calls.filter(
    (call) => call.callee.type === 'MemberExpression' && TABLE_METHODS.has(calleeName(call.callee)),
  );
  const rootCalls = calls[0].callee.type === 'Identifier' ? [calls[0]] : [];
  const scope = sourceCode.getScope(node);

  for (const call of [...tableMethodCalls, ...rootCalls]) {
    const [argument] = call.arguments;
    const name = argument && resolveString(argument, scope);
    if (name) return name.trim().split(/\s+/)[0];
  }
  return null;
}

function resolveString(node, scope) {
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
  if (node.type === 'Identifier') {
    const init = resolveConstInit(node.name, scope);
    if (init && init.type !== 'Identifier') return resolveString(init, scope);
  }
  return null;
}

function resolveConstInit(name, scope) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (!variable) continue;
    const definition = variable.defs[0];
    if (definition?.type === 'Variable' && definition.parent.kind === 'const') return definition.node.init;
    return null;
  }
  return null;
}

function isSettingAcceptedColumn(argument, columns) {
  // .update('updatedAt', value)
  if (argument.type === 'Literal' && typeof argument.value === 'string') {
    return columns.includes(argument.value);
  }

  // Values coming from variables or function calls cannot be checked statically
  if (argument.type !== 'ObjectExpression') return true;

  return argument.properties.some((property) => {
    // A spread may contain the column: give it the benefit of the doubt
    if (property.type === 'SpreadElement') return true;
    if (property.computed) return true;
    const key = property.key.type === 'Identifier' ? property.key.name : property.key.value;
    return columns.includes(key);
  });
}

export default rule;
