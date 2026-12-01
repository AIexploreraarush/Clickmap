import indiaMap, { SvgMapLocation } from '@svg-maps/india';

export interface IndiaRegion extends SvgMapLocation {
  capital: string;
  capitalSearchQuery: string;
}

const STATE_CAPITALS: Record<string, { capital: string; query: string }> = {
  an: { capital: 'Sri Vijaya Puram (Port Blair)', query: 'Port Blair, Andaman and Nicobar Islands' },
  ap: { capital: 'Amaravati', query: 'Amaravati, Andhra Pradesh' },
  ar: { capital: 'Itanagar', query: 'Itanagar, Arunachal Pradesh' },
  as: { capital: 'Dispur', query: 'Dispur, Assam' },
  br: { capital: 'Patna', query: 'Patna, Bihar' },
  ch: { capital: 'Chandigarh', query: 'Chandigarh' },
  ct: { capital: 'Raipur', query: 'Raipur, Chhattisgarh' },
  dn: { capital: 'Silvassa', query: 'Silvassa, Dadra and Nagar Haveli' },
  dd: { capital: 'Daman', query: 'Daman, Daman and Diu' },
  dl: { capital: 'New Delhi', query: 'New Delhi, Delhi' },
  ga: { capital: 'Panaji', query: 'Panaji, Goa' },
  gj: { capital: 'Gandhinagar', query: 'Gandhinagar, Gujarat' },
  hr: { capital: 'Chandigarh', query: 'Chandigarh' },
  hp: { capital: 'Shimla (Winter: Dharamshala)', query: 'Shimla, Himachal Pradesh' },
  jk: { capital: 'Srinagar (Summer) / Jammu (Winter)', query: 'Srinagar, Jammu and Kashmir' },
  jh: { capital: 'Ranchi', query: 'Ranchi, Jharkhand' },
  ka: { capital: 'Bengaluru', query: 'Bengaluru, Karnataka' },
  kl: { capital: 'Thiruvananthapuram', query: 'Thiruvananthapuram, Kerala' },
  ld: { capital: 'Kavaratti', query: 'Kavaratti, Lakshadweep' },
  mp: { capital: 'Bhopal', query: 'Bhopal, Madhya Pradesh' },
  mh: { capital: 'Mumbai', query: 'Mumbai, Maharashtra' },
  mn: { capital: 'Imphal', query: 'Imphal, Manipur' },
  ml: { capital: 'Shillong', query: 'Shillong, Meghalaya' },
  mz: { capital: 'Aizawl', query: 'Aizawl, Mizoram' },
  nl: { capital: 'Kohima', query: 'Kohima, Nagaland' },
  or: { capital: 'Bhubaneswar', query: 'Bhubaneswar, Odisha' },
  py: { capital: 'Puducherry', query: 'Puducherry' },
  pb: { capital: 'Chandigarh', query: 'Chandigarh' },
  rj: { capital: 'Jaipur', query: 'Jaipur, Rajasthan' },
  sk: { capital: 'Gangtok', query: 'Gangtok, Sikkim' },
  tn: { capital: 'Chennai', query: 'Chennai, Tamil Nadu' },
  tg: { capital: 'Hyderabad', query: 'Hyderabad, Telangana' },
  tr: { capital: 'Agartala', query: 'Agartala, Tripura' },
  up: { capital: 'Lucknow', query: 'Lucknow, Uttar Pradesh' },
  ut: { capital: 'Dehradun (Summer: Gairsain)', query: 'Dehradun, Uttarakhand' },
  wb: { capital: 'Kolkata', query: 'Kolkata, West Bengal' },
};

export const INDIA_MAP_VIEWBOX = indiaMap.viewBox;
export const INDIA_MAP_LABEL = indiaMap.label;

export const INDIA_REGIONS: IndiaRegion[] = indiaMap.locations.map((loc) => {
  const cap = STATE_CAPITALS[loc.id];
  return {
    ...loc,
    capital: cap ? cap.capital : loc.name,
    capitalSearchQuery: cap ? cap.query : loc.name,
  };
});

export function buildGoogleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
