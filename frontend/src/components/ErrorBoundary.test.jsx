// ErrorBoundary tests (Week 9): components that crash ON PURPOSE, to check the safety net
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router';
import ErrorBoundary from './ErrorBoundary';
import App from '../App';

// The detail page is swapped for one that always crashes, so we can test the boundary inside the real App
jest.mock('../pages/PropertyDetailPage', () => () => {
  throw new Error('Boom: detail page crashed');
});
jest.mock('../pages/ListingsPage', () => () => <h1>Properties for sale</h1>);

// A component that crashes while `shouldCrash` is true
let shouldCrash = true;
function Bomb() {
  if (shouldCrash) throw new Error('Boom: bad data');
  return <p>Page works again</p>;
}

// React and our componentDidCatch both print the crash with console.error: catch it to keep the output clean
let consoleError;
beforeEach(() => {
  shouldCrash = true;
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => consoleError.mockRestore());

test('with no crash, it just shows the page', () => {
  render(<ErrorBoundary><p>Normal page</p></ErrorBoundary>);
  expect(screen.getByText('Normal page')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('a crash shows the friendly screen instead of a blank page, and logs the details', () => {
  render(<ErrorBoundary><h1>Properties for sale</h1><Bomb /></ErrorBoundary>);

  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to listings' })).toHaveAttribute('href', '/');
  expect(consoleError).toHaveBeenCalledWith('Page crashed:', expect.any(Error), expect.any(String));
});

test('"Try again" draws the page again (and it works if the problem has gone)', () => {
  render(<ErrorBoundary><Bomb /></ErrorBoundary>);
  expect(screen.getByRole('alert')).toBeInTheDocument();

  shouldCrash = false; // the problem goes away (e.g. it was temporary)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(screen.getByText('Page works again')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('in the real App: a crashing page shows the friendly screen, and going to another page clears it', () => {
  // A small button outside the app that changes the address, like the browser's Back button would
  function GoHomeButton() {
    const navigate = useNavigate();
    return <button type="button" onClick={() => navigate('/')}>test: go home</button>;
  }
  render(
    <MemoryRouter initialEntries={['/property/1118381441']}>
      <App />
      <GoHomeButton />
    </MemoryRouter>
  );
  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'test: go home' }));

  expect(screen.getByRole('heading', { name: 'Properties for sale' })).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
