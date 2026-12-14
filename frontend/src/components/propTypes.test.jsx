import PropTypes from 'prop-types';
import ErrorBoundary from './ErrorBoundary';
import OpenHouses from './OpenHouses';
import Pagination from './Pagination';
import PhotoLightbox from './PhotoLightbox';
import PropertyCard from './PropertyCard';
import PropertyFilters from './PropertyFilters';
import PropertyImageCarousel from './PropertyImageCarousel';
import PropertyImageGallery from './PropertyImageGallery';
import PropertyMap from './PropertyMap';
import SortDropdown from './SortDropdown';

// Week 10: React 19 no longer checks propTypes by itself, so this test checks them directly
// with PropTypes.checkPropTypes, using props shaped like the real API data.
// Any mismatch is reported through console.error, so the test watches console.error.

// One property as the API returns it: numbers for price/beds/sqft, text for baths and coordinates
const property = {
  id: 1,
  L_ListingID: '1191063727',
  L_Address: '4386 Toyon Rd',
  L_City: 'Riverside',
  L_State: 'CA',
  L_Photos: '["https://example.com/1.jpg"]',
  L_SystemPrice: 650000,
  L_Keyword2: 3,
  LM_Dec_3: '2.0',
  LM_Int2_3: 1450,
};
const noop = () => {};

const cases = [
  ['PropertyCard', PropertyCard, { property }],
  ['PropertyCard (missing values)', PropertyCard, { property: { L_ListingID: '1', L_SystemPrice: null, LM_Int2_3: null } }],
  ['OpenHouses', OpenHouses, { listingId: '1118381441' }],
  ['Pagination', Pagination, { currentPage: 1, totalPages: 5, onPageChange: noop }],
  ['PhotoLightbox', PhotoLightbox, {
    current: 'https://example.com/1.jpg', position: 0, total: 3, alt: 'Photo',
    onPrevious: noop, onNext: noop, onClose: noop, onFailed: noop,
  }],
  ['PropertyFilters', PropertyFilters, { onSearch: noop, onClear: noop }],
  ['PropertyImageCarousel', PropertyImageCarousel, { photos: ['https://example.com/1.jpg'], alt: 'Photo' }],
  ['PropertyImageGallery', PropertyImageGallery, { photos: [], alt: 'Photo' }],
  ['PropertyMap', PropertyMap, { latitude: '33.938833000', longitude: '-117.4379230', address: '4386 Toyon Rd' }],
  ['PropertyMap (no location)', PropertyMap, { latitude: null, longitude: null, address: 'Address not listed' }],
  ['SortDropdown', SortDropdown, { value: 'price-desc', onChange: noop }],
  ['ErrorBoundary', ErrorBoundary, { children: <p>page</p> }],
];

let errorSpy;
beforeEach(() => {
  errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  PropTypes.resetWarningCache(); // PropTypes only warns once per message; start fresh for each test
});
afterEach(() => errorSpy.mockRestore());

test.each(cases)('%s: real-looking props give no PropTypes warning', (name, Component, props) => {
  expect(Component.propTypes).toBeDefined();
  PropTypes.checkPropTypes(Component.propTypes, props, 'prop', name);
  expect(errorSpy).not.toHaveBeenCalled();
});

test('wrong props are reported (so the check above really works)', () => {
  PropTypes.checkPropTypes(PropertyCard.propTypes, { property: { L_SystemPrice: 650000 } }, 'prop', 'PropertyCard');
  expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('L_ListingID'));

  PropTypes.checkPropTypes(SortDropdown.propTypes, { value: 'cheapest', onChange: noop }, 'prop', 'SortDropdown');
  expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('expected one of'));
});
