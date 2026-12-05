const rules = [
  [/^\/api\/log\/(?:search)?$/, ['GET']],
  [/^\/api\/(?:status|user\/self|log\/stat|data\/|models|group\/)$/, ['GET']],
  [/^\/api\/channel\/(?:[1-9]\d*)?$/, ['GET', 'PUT', 'DELETE']],
  [
    /^\/api\/channel\/(?:search|models|(?:test|update_balance)(?:\/[1-9]\d*)?)$/,
    ['GET'],
  ],
  [/^\/api\/channel\/disabled$/, ['DELETE']],
];
exports.methodsFor = (path) => rules.find(([re]) => re.test(path))?.[1];
