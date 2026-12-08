(function (window) {
  'use strict';
  const races = {
    president: { key: 'president', race_type: 'presidential', label: 'Presidential', short: 'President', api: 'national', scope: 'Nigeria · 36 states + FCT', badge: 'NATIONAL', total: 176846, target: 24, unit: 'states' },
    governor: { key: 'governor', race_type: 'gubernatorial', label: 'Governorship', short: 'Governor', api: 'governor', scope: 'Statewide contest', badge: 'STATEWIDE', total: 176846 },
    senate: { key: 'senate', race_type: 'senatorial', label: 'Senate', short: 'Senate', api: 'senate', scope: '109 senatorial districts', badge: '109 SEATS', total: 109, majority: 55, unit: 'seats' },
    hor: { key: 'hor', race_type: 'hor', label: 'House of Representatives', short: 'HOR', api: 'hor', scope: '360 federal constituencies', badge: '360 SEATS', total: 360, majority: 181, unit: 'seats' },
    assembly: { key: 'assembly', race_type: 'assembly', label: 'State House of Assembly', short: 'State House of Assembly', api: 'assembly', scope: 'State constituencies', badge: 'STATE CONSTITUENCIES' }
  };
  const zones = [
    { code: 'NC', name: 'North Central', states: ['Benue', 'Kogi', 'Kwara', 'Nasarawa', 'Niger', 'Plateau', 'FCT Abuja'] },
    { code: 'NE', name: 'North East', states: ['Adamawa', 'Bauchi', 'Borno', 'Gombe', 'Taraba', 'Yobe'] },
    { code: 'NW', name: 'North West', states: ['Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Sokoto', 'Zamfara'] },
    { code: 'SE', name: 'South East', states: ['Abia', 'Anambra', 'Ebonyi', 'Enugu', 'Imo'] },
    { code: 'SS', name: 'South South', states: ['Akwa Ibom', 'Bayelsa', 'Cross River', 'Delta', 'Edo', 'Rivers'] },
    { code: 'SW', name: 'South West', states: ['Ekiti', 'Lagos', 'Ogun', 'Ondo', 'Osun', 'Oyo'] }
  ];
  window.NEIS_PORTAL_RACES = { races, zones };
})(window);
