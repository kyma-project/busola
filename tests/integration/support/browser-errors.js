// CI logs don't contain the browser console, so a failed test prints its last errors
const MAX_ERRORS = 10;
const MAX_LENGTH = 500;

let errors = [];

const remember = (error) => {
  const text = error.slice(0, MAX_LENGTH);
  errors = [...errors.filter((e) => e !== text), text].slice(-MAX_ERRORS);
};

Cypress.on('test:before:run', () => {
  errors = [];
});

Cypress.on('window:before:load', (win) => {
  const { error } = win.console;
  win.console.error = (...args) => {
    remember(args.map((arg) => arg?.stack ?? String(arg)).join(' '));
    error.apply(win.console, args);
  };

  // files that fail to load only fire an event on their own element, it doesn't bubble
  win.addEventListener(
    'error',
    ({ target }) => {
      const url = target?.src ?? target?.href;
      if (url) remember(`Failed to load ${url}`);
    },
    true,
  );
});

Cypress.on('fail', (err) => {
  if (errors.length) {
    err.message += `\n\nBrowser errors:\n${errors.join('\n')}`;
  }
  throw err;
});
