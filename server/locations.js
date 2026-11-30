const locations = [
  ["aberdeen", "Aberdeen", "Aberdeen", "57.145", "-2.102"],
  ["acc-rington", "Accrington", "Accrington", "53.754", "-2.364"],
  ["basingstoke", "Basingstoke", "Basingstoke", "51.268", "-1.092"],
  ["birmingham-star-city", "Birmingham Star City", "Birmingham", "52.504", "-1.856"],
  ["birmingham-westside", "Birmingham Westside", "Birmingham", "52.477", "-1.907"],
  ["blackburn", "Blackburn", "Blackburn", "53.744", "-2.479"],
  ["bolton", "Bolton", "Bolton", "53.574", "-2.429"],
  ["bradford-leeds-road", "Bradford", "Bradford", "53.808", "-1.760"],
  ["brighton", "Brighton", "Brighton", "50.833", "-0.139"],
  ["bournemouth", "Bournemouth", "Bournemouth", "50.728", "-1.862"],
  ["bristol-cribbs", "Bristol Cribbs", "Bristol", "51.527", "-2.596"],
  ["cambridge", "Cambridge", "Cambridge", "52.204", "0.133"],
  ["cardiff", "Cardiff", "Cardiff", "51.515", "-3.190"],
  ["carlisle", "Carlisle", "Carlisle", "54.897", "-2.936"],
  ["cheshire-oaks", "Cheshire Oaks", "Ellesmere Port", "53.273", "-2.894"],
  ["cleveleys", "Cleveleys", "Thornton-Cleveleys", "53.876", "-3.039"],
  ["crawley", "Crawley", "Crawley", "51.115", "-0.185"],
  ["croydon", "Croydon", "Croydon", "51.376", "-0.098"],
  ["edinburgh-ocean", "Edinburgh Ocean Terminal", "Edinburgh", "55.978", "-3.177"],
  ["exeter", "Exeter", "Exeter", "50.706", "-3.526"],
  ["glasgow-fort", "Glasgow Fort", "Glasgow", "55.864", "-4.135"],
  ["hamilton", "Hamilton", "Hamilton", "55.778", "-4.033"],
  ["hull", "Hull", "Hull", "53.781", "-0.354"],
  ["leeds-the-light", "Leeds The Light", "Leeds", "53.800", "-1.544"],
  ["leicester", "Leicester", "Leicester", "52.636", "-1.126"],
  ["lincoln", "Lincoln", "Lincoln", "53.230", "-0.541"],
  ["london-bromley", "London Bromley", "London", "51.404", "0.017"],
  ["london-croydon-grant", "London Croydon Grant's", "London", "51.376", "-0.098"],
  ["london-finchley-road", "London Finchley Road", "London", "51.547", "-0.181"],
  ["london-hammersmith", "London Hammersmith", "London", "51.492", "-0.224"],
  ["london-islington", "London Islington", "London", "51.533", "-0.106"],
  ["london-leicester-square", "London West End", "London", "51.510", "-0.130"],
  ["london-north-finchley", "London North Finchley", "London", "51.613", "-0.176"],
  ["london-westfield", "London Westfield", "London", "51.507", "-0.221"],
  ["london-westfield-stratford", "London Westfield Stratford", "London", "51.543", "-0.006"],
  ["luton", "Luton", "Luton", "51.884", "-0.425"],
  ["manchester-printworks", "Manchester Printworks", "Manchester", "53.485", "-2.242"],
  ["manchester-quayside", "Manchester Quayside", "Manchester", "53.466", "-2.292"],
  ["merthyr-tydfil", "Merthyr Tydfil", "Merthyr Tydfil", "51.744", "-3.377"],
  ["newcastle", "Newcastle-under-Lyme", "Newcastle", "53.012", "-2.227"],
  ["norwich", "Norwich", "Norwich", "52.628", "1.294"],
  ["nottingham", "Nottingham", "Nottingham", "52.954", "-1.154"],
  ["oxted", "Oxted", "Oxted", "51.258", "0.006"],
  ["portsmouth", "Portsmouth", "Portsmouth", "50.819", "-1.091"],
  ["reading", "Reading", "Reading", "51.455", "-0.971"],
  ["sheffield-meadowhall", "Sheffield Meadowhall", "Sheffield", "53.415", "-1.412"],
  ["shepherds-bush", "Shepherd's Bush", "London", "51.504", "-0.221"],
  ["solihull", "Solihull", "Solihull", "52.413", "-1.778"],
  ["southampton", "Southampton", "Southampton", "50.902", "-1.394"],
  ["southend", "Southend", "Southend-on-Sea", "51.544", "0.707"],
  ["staines", "Staines", "Staines-upon-Thames", "51.434", "-0.516"],
  ["stratford", "Stratford", "Stratford-upon-Avon", "52.191", "-1.708"],
  ["swansea", "Swansea", "Swansea", "51.620", "-3.943"],
  ["teesside", "Teesside", "Middlesbrough", "54.544", "-1.203"],
  ["the-quays", "The Quays", "Glasgow", "55.858", "-4.276"],
  ["thurrock", "Thurrock", "Grays", "51.481", "0.282"],
  ["watford", "Watford", "Watford", "51.657", "-0.397"],
  ["westwood-cross", "Westwood Cross", "Broadstairs", "51.355", "1.432"],
  ["york-clifton-moor", "York Clifton Moor", "York", "53.983", "-1.119"],
].map(([id, name, city, latitude, longitude]) => ({
  id,
  name,
  city,
  slug: id,
  latitude: Number(latitude),
  longitude: Number(longitude),
}));

export const LOCATION_CATALOG = locations;

function distanceMiles(from, to) {
  const earthRadiusMiles = 3958.8;
  const latitudeDelta = (to.latitude - from.latitude) * Math.PI / 180;
  const longitudeDelta = (to.longitude - from.longitude) * Math.PI / 180;
  const a = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(from.latitude * Math.PI / 180) * Math.cos(to.latitude * Math.PI / 180) * Math.sin(longitudeDelta / 2) ** 2;
  return earthRadiusMiles * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findLocation(id) {
  return LOCATION_CATALOG.find((location) => location.id === id || location.slug === id);
}

export function searchLocations({ query = "", latitude, longitude } = {}) {
  const normalized = query.trim().toLowerCase();
  const origin = Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
  return LOCATION_CATALOG
    .filter((location) => !normalized || `${location.name} ${location.city}`.toLowerCase().includes(normalized))
    .map((location) => ({ ...location, distance: origin ? distanceMiles(origin, location) : null }))
    .sort((left, right) => origin ? left.distance - right.distance : left.name.localeCompare(right.name))
    .slice(0, 30)
    .map((location) => ({ ...location, distanceLabel: location.distance == null ? "Vue cinema" : `${location.distance.toFixed(1)} miles` }));
}
