import { Component } from 'react';
import PropTypes from 'prop-types';
import './ErrorBoundary.css';

// Error Boundary (Week 9): a safety net. If any component inside it crashes while drawing,
// React shows this friendly screen instead of a blank white page.
// It must be a class: React only offers "catch a crash below me" to class components.
export default class ErrorBoundary extends Component {
  state = { error: null }; // null = everything is fine

  // React calls this when a component below crashes: remember the error, so render() shows the friendly screen
  static getDerivedStateFromError(error) {
    return { error };
  }

  // Also called after a crash: write the details to the browser console for developers
  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info.componentStack);
  }

  // "Try again": forget the error and draw the page again
  handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div className="error-boundary" role="alert">
          <h1>Something went wrong</h1>
          <p>Sorry, this page hit an unexpected problem. You can try again, or go back to the listings.</p>
          <div className="error-boundary-actions">
            <button type="button" onClick={this.handleRetry}>Try again</button>
            {/* A plain link (not React Router): reloads the whole app, which works even if the router is what broke */}
            <a href="/">Back to listings</a>
          </div>
        </div>
      );
    }
    return this.props.children; // no crash: show the page as normal
  }
}

// PropTypes (Week 10): the page(s) to protect.
// Not PropTypes.node: prop-types 15.8 doesn't recognise React 19 elements and would wrongly warn.
// A React element is an object, so this list allows everything React can draw.
ErrorBoundary.propTypes = {
  children: PropTypes.oneOfType([PropTypes.object, PropTypes.array, PropTypes.string, PropTypes.number, PropTypes.bool]),
};
