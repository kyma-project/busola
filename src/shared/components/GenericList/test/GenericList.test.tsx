import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { BrowserRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { columnLayoutAtom } from 'state/columnLayoutAtom';
import { GenericList } from '../GenericList';

vi.mock('shared/components/GenericList/SearchInput', () => ({
  SearchInput: ({
    handleQueryChange,
  }: {
    handleQueryChange: (query: string) => void;
  }) => <button onClick={() => handleQueryChange('my-pod')}>search</button>,
}));

const renderList = () => {
  const store = createStore();
  store.set(columnLayoutAtom, {
    layout: 'TwoColumnsMidExpanded',
    startColumn: { resourceType: 'Pods' },
    midColumn: null,
    endColumn: null,
  } as any);

  render(
    <Provider store={store}>
      <BrowserRouter>
        <GenericList
          resourceType="Pods"
          entries={[{ name: 'my-pod' }]}
          headerRenderer={() => ['Name']}
          rowRenderer={(entry) => [entry.name]}
        />
      </BrowserRouter>
    </Provider>,
  );
};

describe('GenericList search in the URL', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('adds the search and keeps the other params', async () => {
    window.history.replaceState({}, '', '/pods?layout=TwoColumnsMidExpanded');
    renderList();

    fireEvent.click(screen.getByText('search'));
    await act(() => vi.advanceTimersByTimeAsync(3000));

    expect(window.location.search).toBe(
      '?layout=TwoColumnsMidExpanded&search=my-pod',
    );
  });

  it('does not bring back params removed by a navigation that is still rendering', async () => {
    window.history.replaceState({}, '', '/pods?showEdit=true');
    renderList();

    fireEvent.click(screen.getByText('search'));
    // changes the URL without React Router noticing, as during a pending transition
    window.history.replaceState({}, '', '/pods');
    await act(() => vi.advanceTimersByTimeAsync(3000));

    expect(window.location.search).toBe('?search=my-pod');
  });
});
