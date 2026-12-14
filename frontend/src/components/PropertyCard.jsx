import { useNavigate } from 'react-router';
import {
  getPhotos,
  formatPrice,
  formatSqft,
  formatCount,
  formatAddress,
  formatCityState,
} from '../utils/property';
import PropertyImageCarousel from './PropertyImageCarousel';
import PropTypes from 'prop-types';
import './PropertyCard.css';

// One property card (Week 5): photos (carousel, Week 8), price, address, city/state, beds, baths, sqft
export default function PropertyCard({ property }) {
  const navigate = useNavigate();
  const address = formatAddress(property.L_Address);

  // Week 8: clicking the card opens this home's detail page
  function openDetail() {
    navigate(`/property/${property.L_ListingID}`);
  }

  return (
    <article className="property-card" onClick={openDetail}>
      <PropertyImageCarousel photos={getPhotos(property.L_Photos)} alt={`Photo of ${address}`} />

      <div className="property-card-body">
        <p className="property-card-price">{formatPrice(property.L_SystemPrice)}</p>
        <p className="property-card-address">{address}</p>
        <p className="property-card-location">{formatCityState(property.L_City, property.L_State)}</p>
        <p className="property-card-specs">
          {formatCount(property.L_Keyword2)} beds · {formatCount(property.LM_Dec_3)} baths ·{' '}
          {formatSqft(property.LM_Int2_3)}
        </p>
      </div>
    </article>
  );
}

// PropTypes (Week 10): the props this component expects, as documentation.
// Number-like columns can arrive as numbers or as text from MySQL (e.g. baths "2.0"), so both are allowed.
PropertyCard.propTypes = {
  property: PropTypes.shape({
    id: PropTypes.number,
    L_ListingID: PropTypes.string.isRequired,
    L_Address: PropTypes.string,
    L_City: PropTypes.string,
    L_State: PropTypes.string,
    L_Photos: PropTypes.string,
    L_SystemPrice: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    L_Keyword2: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    LM_Dec_3: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    LM_Int2_3: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  }).isRequired,
};
