// ================================================================
// NEIS — data.js  v4.0 (PRODUCTION)
// Static reference data only — NO mock or generated data
// All result/candidate/vote data comes from API endpoints
// ================================================================

const NEIS_DATA = (() => {

  // ── 36 States + FCT — Static Geography ──────────────────────
  const STATES = [
    { code: 'AB', name: 'Abia', zone: 'SE' },
    { code: 'AD', name: 'Adamawa', zone: 'NE' },
    { code: 'AK', name: 'Akwa Ibom', zone: 'SS' },
    { code: 'AN', name: 'Anambra', zone: 'SE' },
    { code: 'BA', name: 'Bauchi', zone: 'NE' },
    { code: 'BY', name: 'Bayelsa', zone: 'SS' },
    { code: 'BE', name: 'Benue', zone: 'NC' },
    { code: 'BO', name: 'Borno', zone: 'NE' },
    { code: 'CR', name: 'Cross River', zone: 'SS' },
    { code: 'DE', name: 'Delta', zone: 'SS' },
    { code: 'EB', name: 'Ebonyi', zone: 'SE' },
    { code: 'ED', name: 'Edo', zone: 'SS' },
    { code: 'EK', name: 'Ekiti', zone: 'SW' },
    { code: 'EN', name: 'Enugu', zone: 'SE' },
    { code: 'FC', name: 'FCT Abuja', zone: 'NC', isFCT: true },
    { code: 'GO', name: 'Gombe', zone: 'NE' },
    { code: 'IM', name: 'Imo', zone: 'SE' },
    { code: 'JI', name: 'Jigawa', zone: 'NW' },
    { code: 'KD', name: 'Kaduna', zone: 'NW' },
    { code: 'KN', name: 'Kano', zone: 'NW' },
    { code: 'KT', name: 'Katsina', zone: 'NW' },
    { code: 'KB', name: 'Kebbi', zone: 'NW' },
    { code: 'KO', name: 'Kogi', zone: 'NC' },
    { code: 'KW', name: 'Kwara', zone: 'NC' },
    { code: 'LA', name: 'Lagos', zone: 'SW' },
    { code: 'NA', name: 'Nasarawa', zone: 'NC' },
    { code: 'NI', name: 'Niger', zone: 'NC' },
    { code: 'OG', name: 'Ogun', zone: 'SW' },
    { code: 'ON', name: 'Ondo', zone: 'SW' },
    { code: 'OS', name: 'Osun', zone: 'SW' },
    { code: 'OY', name: 'Oyo', zone: 'SW' },
    { code: 'PL', name: 'Plateau', zone: 'NC' },
    { code: 'RV', name: 'Rivers', zone: 'SS' },
    { code: 'SO', name: 'Sokoto', zone: 'NW' },
    { code: 'TA', name: 'Taraba', zone: 'NE' },
    { code: 'YO', name: 'Yobe', zone: 'NE' },
    { code: 'ZA', name: 'Zamfara', zone: 'NW' },
  ];

  // ── Parties — Static Reference ────────────────────────────────
  const PARTIES = {
    APC: { name: 'APC', full: 'All Progressives Congress', color: '#00c853', bg: 'rgba(0,200,83,0.12)', logo: '🟢' },
    PDP: { name: 'PDP', full: 'Peoples Democratic Party', color: '#29b6f6', bg: 'rgba(41,182,246,0.12)', logo: '🔵' },
    LP: { name: 'LP', full: 'Labour Party', color: '#ff6f00', bg: 'rgba(255,111,0,0.12)', logo: '🟠' },
    NNPP: { name: 'NNPP', full: 'New Nigeria Peoples Party', color: '#ab47bc', bg: 'rgba(171,71,188,0.12)', logo: '🟣' },
    APGA: { name: 'APGA', full: 'All Progressives Grand Alliance', color: '#ffc107', bg: 'rgba(255,193,7,0.12)', logo: '🟡' },
    SDP: { name: 'SDP', full: 'Social Democratic Party', color: '#ef5350', bg: 'rgba(239,83,80,0.12)', logo: '🔴' },
    ADC: { name: 'ADC', full: 'African Democratic Congress', color: '#66bb6a', bg: 'rgba(102,187,106,0.12)', logo: '🟢' },
    YPP: { name: 'YPP', full: 'Young Progressives Party', color: '#26c6da', bg: 'rgba(38,198,218,0.12)', logo: '🔵' },
    ADP: { name: 'ADP', full: 'Action Democratic Party', color: '#8d6e63', bg: 'rgba(141,110,99,0.12)', logo: '🟤' },
    PRP: { name: 'PRP', full: 'Peoples Redemption Party', color: '#5c6bc0', bg: 'rgba(92,107,192,0.12)', logo: '🟣' },
    A: { name: 'A', full: 'Accord', color: '#008080', bg: 'rgba(0,128,128,0.12)', logo: '🔷' },
    AA: { name: 'AA', full: 'Action Alliance', color: '#4682B4', bg: 'rgba(70,130,180,0.12)', logo: '🟦' },
    AAC: { name: 'AAC', full: 'African Action Congress', color: '#FF4500', bg: 'rgba(255,69,0,0.12)', logo: '🔥' },
    APM: { name: 'APM', full: 'Allied Peoples Movement', color: '#800080', bg: 'rgba(128,0,128,0.12)', logo: '🔮' },
    APP: { name: 'APP', full: 'Action Peoples Party', color: '#FF1493', bg: 'rgba(255,20,147,0.12)', logo: '💖' },
    BP: { name: 'BP', full: 'Boot Party', color: '#0000FF', bg: 'rgba(0,0,255,0.12)', logo: '👢' },
    NRM: { name: 'NRM', full: 'National Rescue Movement', color: '#008000', bg: 'rgba(0,128,0,0.12)', logo: '🛡️' },
    ZLP: { name: 'ZLP', full: 'Zenith Labour Party', color: '#9400D3', bg: 'rgba(148,0,211,0.12)', logo: '⚡' },
    DLA: { name: 'DLA', full: 'Democratic Leadership Alliance', color: '#4B0082', bg: 'rgba(75,0,130,0.12)', logo: '👑' },
    NDC: { name: 'NDC', full: 'Nigeria Democratic Congress', color: '#FF6347', bg: 'rgba(255,99,71,0.12)', logo: '🏛️' }
  };

  // ── State Metadata (from seed.sql / INEC data) ──────────────
  // Static geographical info only — NO generated voter stats
  const STATE_META = {
    AB: { lgas: 17, wards: 184, registered_voters: 1551600 },
    AD: { lgas: 21, wards: 226, registered_voters: 1987200 },
    AK: { lgas: 31, wards: 329, registered_voters: 2463200 },
    AN: { lgas: 21, wards: 326, registered_voters: 2444800 },
    BA: { lgas: 20, wards: 192, registered_voters: 2338400 },
    BY: { lgas: 8, wards: 105, registered_voters: 785000 },
    BE: { lgas: 23, wards: 276, registered_voters: 2564700 },
    BO: { lgas: 27, wards: 302, registered_voters: 2306200 },
    CR: { lgas: 18, wards: 196, registered_voters: 1674200 },
    DE: { lgas: 25, wards: 270, registered_voters: 2850000 },
    EB: { lgas: 13, wards: 171, registered_voters: 1353200 },
    ED: { lgas: 18, wards: 192, registered_voters: 2280600 },
    EK: { lgas: 16, wards: 177, registered_voters: 1063800 },
    EN: { lgas: 17, wards: 260, registered_voters: 2022800 },
    FC: { lgas: 6, wards: 62, registered_voters: 1122000 },
    GO: { lgas: 11, wards: 114, registered_voters: 1232800 },
    IM: { lgas: 27, wards: 305, registered_voters: 2077200 },
    JI: { lgas: 27, wards: 287, registered_voters: 2555800 },
    KD: { lgas: 23, wards: 255, registered_voters: 4198000 },
    KN: { lgas: 44, wards: 484, registered_voters: 5720000 },
    KT: { lgas: 34, wards: 361, registered_voters: 2983800 },
    KB: { lgas: 21, wards: 225, registered_voters: 1721800 },
    KO: { lgas: 21, wards: 239, registered_voters: 1834400 },
    KW: { lgas: 16, wards: 193, registered_voters: 1474800 },
    LA: { lgas: 20, wards: 245, registered_voters: 7060900 },
    NA: { lgas: 13, wards: 147, registered_voters: 1317600 },
    NI: { lgas: 25, wards: 274, registered_voters: 2534200 },
    OG: { lgas: 20, wards: 236, registered_voters: 2432600 },
    ON: { lgas: 18, wards: 203, registered_voters: 1982300 },
    OS: { lgas: 30, wards: 332, registered_voters: 2339233, pvcs_collected: 1906390, pvcs_uncollected: 432843 },
    OY: { lgas: 33, wards: 352, registered_voters: 2916000 },
    PL: { lgas: 17, wards: 207, registered_voters: 2380200 },
    RV: { lgas: 23, wards: 319, registered_voters: 3466200 },
    SO: { lgas: 23, wards: 244, registered_voters: 1868000 },
    TA: { lgas: 16, wards: 168, registered_voters: 1717000 },
    YO: { lgas: 17, wards: 178, registered_voters: 1540600 },
    ZA: { lgas: 14, wards: 148, registered_voters: 1628200 },
  };

  return {
    STATES,
    PARTIES,
    STATE_META,
  };
})();

// Expose the reference geography for modular public shells that load this dataset.
window.NEIS_DATA = NEIS_DATA;
