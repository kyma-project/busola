// For '[some-attribute]:visible', jQuery checks the visibility of every element on the page
// before it looks at the attribute. Filtering the matches afterwards is much faster.
const filterVisibleLast = function (originalQuery, selector, ...args) {
  const isSingleVisible =
    typeof selector === 'string' &&
    /^[^,]*:visible$/.test(selector.replace(/"[^"]*"|'[^']*'/g, ''));

  if (!isSingleVisible) return originalQuery.call(this, selector, ...args);

  const query = originalQuery.call(
    this,
    selector.slice(0, -':visible'.length),
    ...args,
  );

  return (subject) => {
    const $visible = query(subject).filter(':visible');
    // shown in the error message when nothing matches
    $visible.selector = selector;
    return $visible;
  };
};

Cypress.Commands.overwriteQuery('get', filterVisibleLast);
Cypress.Commands.overwriteQuery('find', filterVisibleLast);
