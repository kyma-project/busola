import { useRef } from 'react';
import { NotificationProvider, useNotification } from './NotificationContext';

const NotifyButton = () => {
  const { notifySuccess } = useNotification();
  const count = useRef(0);

  return (
    <button
      onClick={() => notifySuccess({ content: `Message ${++count.current}` })}
    >
      Notify
    </button>
  );
};

describe('NotificationProvider', () => {
  it('Shows a message that arrives while the previous one closes', () => {
    cy.mount(
      <NotificationProvider defaultVisibilityTime={500}>
        <NotifyButton />
      </NotificationProvider>,
    );

    cy.contains('button', 'Notify').then(([button]) => {
      button.ownerDocument.addEventListener('close', () => button.click(), {
        once: true,
        capture: true,
      });
      button.click();
    });

    cy.contains('ui5-toast[open]', 'Message 2').should('be.visible');
    cy.get('ui5-toast[open]').should('not.exist');

    cy.contains('button', 'Notify').click();
    cy.contains('ui5-toast[open]', 'Message 3').should('be.visible');
  });
});
