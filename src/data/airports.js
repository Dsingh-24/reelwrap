// Curated global airport dataset for instant offline search (IATA, city, country, lat, lng).
// Users can also add any custom city/coordinate directly in the app.
export const AIRPORTS = [
  // India & South Asia
  { code: 'DEL', city: 'New Delhi', country: 'India', lat: 28.5562, lng: 77.1 },
  { code: 'BOM', city: 'Mumbai', country: 'India', lat: 19.0896, lng: 72.8656 },
  { code: 'BLR', city: 'Bengaluru', country: 'India', lat: 13.1986, lng: 77.7066 },
  { code: 'HYD', city: 'Hyderabad', country: 'India', lat: 17.2403, lng: 78.4294 },
  { code: 'MAA', city: 'Chennai', country: 'India', lat: 12.9941, lng: 80.1709 },
  { code: 'CCU', city: 'Kolkata', country: 'India', lat: 22.6547, lng: 88.4467 },
  { code: 'GOI', city: 'Goa', country: 'India', lat: 15.3808, lng: 73.8314 },
  { code: 'GOX', city: 'North Goa', country: 'India', lat: 15.7367, lng: 73.8686 },
  { code: 'COK', city: 'Kochi', country: 'India', lat: 10.152, lng: 76.4019 },
  { code: 'AMD', city: 'Ahmedabad', country: 'India', lat: 23.0772, lng: 72.6347 },
  { code: 'PNQ', city: 'Pune', country: 'India', lat: 18.5822, lng: 73.9197 },
  { code: 'JAI', city: 'Jaipur', country: 'India', lat: 26.8242, lng: 75.8122 },
  { code: 'IXC', city: 'Chandigarh', country: 'India', lat: 30.6735, lng: 76.7885 },
  { code: 'ATQ', city: 'Amritsar', country: 'India', lat: 31.7096, lng: 74.7973 },
  { code: 'SXR', city: 'Srinagar', country: 'India', lat: 33.9871, lng: 74.7742 },
  { code: 'IXL', city: 'Leh', country: 'India', lat: 34.1359, lng: 77.5465 },
  { code: 'UDR', city: 'Udaipur', country: 'India', lat: 24.6177, lng: 73.8961 },
  { code: 'VNS', city: 'Varanasi', country: 'India', lat: 25.4524, lng: 82.8593 },
  { code: 'LKO', city: 'Lucknow', country: 'India', lat: 26.7606, lng: 80.8893 },
  { code: 'GAU', city: 'Guwahati', country: 'India', lat: 26.1061, lng: 91.5859 },
  { code: 'TRV', city: 'Thiruvananthapuram', country: 'India', lat: 8.4821, lng: 76.9201 },
  { code: 'IXB', city: 'Bagdogra', country: 'India', lat: 26.6812, lng: 88.3286 },
  { code: 'IXZ', city: 'Port Blair', country: 'India', lat: 11.6412, lng: 92.7297 },
  { code: 'KTM', city: 'Kathmandu', country: 'Nepal', lat: 27.6966, lng: 85.3591 },
  { code: 'CMB', city: 'Colombo', country: 'Sri Lanka', lat: 7.1808, lng: 79.8841 },
  { code: 'MLE', city: 'Malé', country: 'Maldives', lat: 4.1918, lng: 73.5291 },
  { code: 'PBH', city: 'Paro', country: 'Bhutan', lat: 27.4032, lng: 89.4246 },
  { code: 'DAC', city: 'Dhaka', country: 'Bangladesh', lat: 23.8433, lng: 90.3978 },
  { code: 'KHI', city: 'Karachi', country: 'Pakistan', lat: 24.9065, lng: 67.1608 },
  { code: 'LHE', city: 'Lahore', country: 'Pakistan', lat: 31.5216, lng: 74.4036 },
  { code: 'ISB', city: 'Islamabad', country: 'Pakistan', lat: 33.5605, lng: 72.8526 },

  // Middle East
  { code: 'DXB', city: 'Dubai', country: 'UAE', lat: 25.2532, lng: 55.3657 },
  { code: 'AUH', city: 'Abu Dhabi', country: 'UAE', lat: 24.433, lng: 54.6511 },
  { code: 'SHJ', city: 'Sharjah', country: 'UAE', lat: 25.3286, lng: 55.5172 },
  { code: 'DOH', city: 'Doha', country: 'Qatar', lat: 25.2731, lng: 51.6081 },
  { code: 'MCT', city: 'Muscat', country: 'Oman', lat: 23.5933, lng: 58.2844 },
  { code: 'RUH', city: 'Riyadh', country: 'Saudi Arabia', lat: 24.9576, lng: 46.6988 },
  { code: 'JED', city: 'Jeddah', country: 'Saudi Arabia', lat: 21.6796, lng: 39.1565 },
  { code: 'BAH', city: 'Bahrain', country: 'Bahrain', lat: 26.2708, lng: 50.6336 },
  { code: 'KWI', city: 'Kuwait City', country: 'Kuwait', lat: 29.2266, lng: 47.9689 },
  { code: 'AMM', city: 'Amman', country: 'Jordan', lat: 31.7226, lng: 35.9932 },
  { code: 'TLV', city: 'Tel Aviv', country: 'Israel', lat: 32.0114, lng: 34.8867 },
  { code: 'GYD', city: 'Baku', country: 'Azerbaijan', lat: 40.4675, lng: 50.0467 },
  { code: 'TBS', city: 'Tbilisi', country: 'Georgia', lat: 41.6692, lng: 44.9547 },
  { code: 'EVN', city: 'Yerevan', country: 'Armenia', lat: 40.1473, lng: 44.3959 },
  { code: 'TAS', city: 'Tashkent', country: 'Uzbekistan', lat: 41.2579, lng: 69.2812 },
  { code: 'ALA', city: 'Almaty', country: 'Kazakhstan', lat: 43.3521, lng: 77.0405 },

  // East & Southeast Asia
  { code: 'SIN', city: 'Singapore', country: 'Singapore', lat: 1.3644, lng: 103.9915 },
  { code: 'BKK', city: 'Bangkok', country: 'Thailand', lat: 13.69, lng: 100.7501 },
  { code: 'HKT', city: 'Phuket', country: 'Thailand', lat: 8.1132, lng: 98.3169 },
  { code: 'CNX', city: 'Chiang Mai', country: 'Thailand', lat: 18.7668, lng: 98.9626 },
  { code: 'KUL', city: 'Kuala Lumpur', country: 'Malaysia', lat: 2.7456, lng: 101.7099 },
  { code: 'PEN', city: 'Penang', country: 'Malaysia', lat: 5.2971, lng: 100.2769 },
  { code: 'DPS', city: 'Bali', country: 'Indonesia', lat: -8.7482, lng: 115.1672 },
  { code: 'CGK', city: 'Jakarta', country: 'Indonesia', lat: -6.1256, lng: 106.6559 },
  { code: 'SGN', city: 'Ho Chi Minh City', country: 'Vietnam', lat: 10.8188, lng: 106.6519 },
  { code: 'HAN', city: 'Hanoi', country: 'Vietnam', lat: 21.2212, lng: 105.8072 },
  { code: 'DAD', city: 'Da Nang', country: 'Vietnam', lat: 16.0439, lng: 108.1994 },
  { code: 'REP', city: 'Siem Reap', country: 'Cambodia', lat: 13.4107, lng: 103.8128 },
  { code: 'MNL', city: 'Manila', country: 'Philippines', lat: 14.5086, lng: 121.0194 },
  { code: 'CEB', city: 'Cebu', country: 'Philippines', lat: 10.3075, lng: 123.9794 },
  { code: 'HKG', city: 'Hong Kong', country: 'Hong Kong', lat: 22.308, lng: 113.9185 },
  { code: 'TPE', city: 'Taipei', country: 'Taiwan', lat: 25.0777, lng: 121.2328 },
  { code: 'PVG', city: 'Shanghai', country: 'China', lat: 31.1443, lng: 121.8083 },
  { code: 'PEK', city: 'Beijing', country: 'China', lat: 40.0799, lng: 116.6031 },
  { code: 'CAN', city: 'Guangzhou', country: 'China', lat: 23.3924, lng: 113.2988 },
  { code: 'SZX', city: 'Shenzhen', country: 'China', lat: 22.6393, lng: 113.8107 },
  { code: 'CTU', city: 'Chengdu', country: 'China', lat: 30.5785, lng: 103.9471 },
  { code: 'ICN', city: 'Seoul', country: 'South Korea', lat: 37.4602, lng: 126.4407 },
  { code: 'PUS', city: 'Busan', country: 'South Korea', lat: 35.1795, lng: 128.9382 },
  { code: 'CJU', city: 'Jeju', country: 'South Korea', lat: 33.5113, lng: 126.493 },
  { code: 'NRT', city: 'Tokyo Narita', country: 'Japan', lat: 35.772, lng: 140.3929 },
  { code: 'HND', city: 'Tokyo Haneda', country: 'Japan', lat: 35.5494, lng: 139.7798 },
  { code: 'KIX', city: 'Osaka', country: 'Japan', lat: 34.432, lng: 135.2304 },
  { code: 'CTS', city: 'Sapporo', country: 'Japan', lat: 42.7752, lng: 141.6923 },
  { code: 'FUK', city: 'Fukuoka', country: 'Japan', lat: 33.5859, lng: 130.451 },
  { code: 'OKA', city: 'Okinawa', country: 'Japan', lat: 26.1958, lng: 127.6459 },

  // Oceania
  { code: 'SYD', city: 'Sydney', country: 'Australia', lat: -33.9399, lng: 151.1753 },
  { code: 'MEL', city: 'Melbourne', country: 'Australia', lat: -37.669, lng: 144.841 },
  { code: 'BNE', city: 'Brisbane', country: 'Australia', lat: -27.3942, lng: 153.1218 },
  { code: 'PER', city: 'Perth', country: 'Australia', lat: -31.9403, lng: 115.967 },
  { code: 'AKL', city: 'Auckland', country: 'New Zealand', lat: -37.0082, lng: 174.785 },
  { code: 'ZQN', city: 'Queenstown', country: 'New Zealand', lat: -45.0211, lng: 168.7392 },
  { code: 'CHC', city: 'Christchurch', country: 'New Zealand', lat: -43.4894, lng: 172.5322 },
  { code: 'NAN', city: 'Nadi', country: 'Fiji', lat: -17.7554, lng: 177.4434 },
  { code: 'PPT', city: 'Tahiti', country: 'French Polynesia', lat: -17.5537, lng: -149.607 },

  // Europe
  { code: 'LHR', city: 'London Heathrow', country: 'United Kingdom', lat: 51.47, lng: -0.4543 },
  { code: 'LGW', city: 'London Gatwick', country: 'United Kingdom', lat: 51.1537, lng: -0.1821 },
  { code: 'MAN', city: 'Manchester', country: 'United Kingdom', lat: 53.3537, lng: -2.275 },
  { code: 'EDI', city: 'Edinburgh', country: 'United Kingdom', lat: 55.95, lng: -3.3725 },
  { code: 'DUB', city: 'Dublin', country: 'Ireland', lat: 53.4264, lng: -6.2499 },
  { code: 'CDG', city: 'Paris', country: 'France', lat: 49.0097, lng: 2.5479 },
  { code: 'ORY', city: 'Paris Orly', country: 'France', lat: 48.7262, lng: 2.3652 },
  { code: 'NCE', city: 'Nice', country: 'France', lat: 43.6584, lng: 7.2159 },
  { code: 'LYS', city: 'Lyon', country: 'France', lat: 45.7256, lng: 5.0811 },
  { code: 'AMS', city: 'Amsterdam', country: 'Netherlands', lat: 52.3105, lng: 4.7683 },
  { code: 'BRU', city: 'Brussels', country: 'Belgium', lat: 50.9014, lng: 4.4844 },
  { code: 'FRA', city: 'Frankfurt', country: 'Germany', lat: 50.0379, lng: 8.5622 },
  { code: 'MUC', city: 'Munich', country: 'Germany', lat: 48.3537, lng: 11.775 },
  { code: 'BER', city: 'Berlin', country: 'Germany', lat: 52.3667, lng: 13.5033 },
  { code: 'HAM', city: 'Hamburg', country: 'Germany', lat: 53.6304, lng: 9.9882 },
  { code: 'ZRH', city: 'Zurich', country: 'Switzerland', lat: 47.4647, lng: 8.5492 },
  { code: 'GVA', city: 'Geneva', country: 'Switzerland', lat: 46.2381, lng: 6.1089 },
  { code: 'VIE', city: 'Vienna', country: 'Austria', lat: 48.1103, lng: 16.5697 },
  { code: 'PRG', city: 'Prague', country: 'Czechia', lat: 50.1008, lng: 14.26 },
  { code: 'BUD', city: 'Budapest', country: 'Hungary', lat: 47.4369, lng: 19.2556 },
  { code: 'WAW', city: 'Warsaw', country: 'Poland', lat: 52.1657, lng: 20.9671 },
  { code: 'KRK', city: 'Kraków', country: 'Poland', lat: 50.0777, lng: 19.7848 },
  { code: 'MAD', city: 'Madrid', country: 'Spain', lat: 40.4983, lng: -3.5676 },
  { code: 'BCN', city: 'Barcelona', country: 'Spain', lat: 41.2974, lng: 2.0833 },
  { code: 'PMI', city: 'Mallorca', country: 'Spain', lat: 39.5517, lng: 2.7388 },
  { code: 'AGP', city: 'Málaga', country: 'Spain', lat: 36.6749, lng: -4.4991 },
  { code: 'SVQ', city: 'Seville', country: 'Spain', lat: 37.418, lng: -5.8931 },
  { code: 'LIS', city: 'Lisbon', country: 'Portugal', lat: 38.7742, lng: -9.1342 },
  { code: 'OPO', city: 'Porto', country: 'Portugal', lat: 41.2481, lng: -8.6814 },
  { code: 'FCO', city: 'Rome', country: 'Italy', lat: 41.8003, lng: 12.2389 },
  { code: 'MXP', city: 'Milan', country: 'Italy', lat: 45.6306, lng: 8.7281 },
  { code: 'VCE', city: 'Venice', country: 'Italy', lat: 45.5053, lng: 12.3519 },
  { code: 'NAP', city: 'Naples', country: 'Italy', lat: 40.886, lng: 14.2908 },
  { code: 'FLR', city: 'Florence', country: 'Italy', lat: 43.81, lng: 11.2051 },
  { code: 'ATH', city: 'Athens', country: 'Greece', lat: 37.9364, lng: 23.9445 },
  { code: 'JTR', city: 'Santorini', country: 'Greece', lat: 36.3992, lng: 25.4793 },
  { code: 'JMK', city: 'Mykonos', country: 'Greece', lat: 37.4351, lng: 25.3481 },
  { code: 'IST', city: 'Istanbul', country: 'Turkey', lat: 41.2753, lng: 28.7519 },
  { code: 'ASR', city: 'Cappadocia', country: 'Turkey', lat: 38.7704, lng: 35.4954 },
  { code: 'AYT', city: 'Antalya', country: 'Turkey', lat: 36.8987, lng: 30.8005 },
  { code: 'CPH', city: 'Copenhagen', country: 'Denmark', lat: 55.618, lng: 12.6508 },
  { code: 'ARN', city: 'Stockholm', country: 'Sweden', lat: 59.6519, lng: 17.9186 },
  { code: 'OSL', city: 'Oslo', country: 'Norway', lat: 60.1939, lng: 11.1004 },
  { code: 'TOS', city: 'Tromsø', country: 'Norway', lat: 69.6833, lng: 18.9189 },
  { code: 'HEL', city: 'Helsinki', country: 'Finland', lat: 60.3172, lng: 24.9633 },
  { code: 'RVN', city: 'Rovaniemi', country: 'Finland', lat: 66.5648, lng: 25.8304 },
  { code: 'KEF', city: 'Reykjavík', country: 'Iceland', lat: 63.985, lng: -22.6056 },
  { code: 'DBV', city: 'Dubrovnik', country: 'Croatia', lat: 42.5614, lng: 18.2682 },
  { code: 'SPU', city: 'Split', country: 'Croatia', lat: 43.5389, lng: 16.298 },
  { code: 'MLA', city: 'Malta', country: 'Malta', lat: 35.8575, lng: 14.4775 },
  { code: 'OTP', city: 'Bucharest', country: 'Romania', lat: 44.5711, lng: 26.085 },

  // Africa
  { code: 'CAI', city: 'Cairo', country: 'Egypt', lat: 30.1219, lng: 31.4056 },
  { code: 'CMN', city: 'Casablanca', country: 'Morocco', lat: 33.3675, lng: -7.5899 },
  { code: 'RAK', city: 'Marrakech', country: 'Morocco', lat: 31.6069, lng: -8.0363 },
  { code: 'NBO', city: 'Nairobi', country: 'Kenya', lat: -1.3192, lng: 36.9278 },
  { code: 'ADD', city: 'Addis Ababa', country: 'Ethiopia', lat: 8.9779, lng: 38.7993 },
  { code: 'ZNZ', city: 'Zanzibar', country: 'Tanzania', lat: -6.222, lng: 39.2249 },
  { code: 'JRO', city: 'Kilimanjaro', country: 'Tanzania', lat: -3.4294, lng: 37.0745 },
  { code: 'CPT', city: 'Cape Town', country: 'South Africa', lat: -33.9715, lng: 18.6021 },
  { code: 'JNB', city: 'Johannesburg', country: 'South Africa', lat: -26.1367, lng: 28.2411 },
  { code: 'MRU', city: 'Mauritius', country: 'Mauritius', lat: -20.4302, lng: 57.6836 },
  { code: 'SEZ', city: 'Seychelles', country: 'Seychelles', lat: -4.6743, lng: 55.5218 },
  { code: 'LOS', city: 'Lagos', country: 'Nigeria', lat: 6.5774, lng: 3.3212 },
  { code: 'ACC', city: 'Accra', country: 'Ghana', lat: 5.6052, lng: -0.1668 },
  { code: 'WDH', city: 'Windhoek', country: 'Namibia', lat: -22.4799, lng: 17.4709 },

  // North America
  { code: 'JFK', city: 'New York JFK', country: 'United States', lat: 40.6413, lng: -73.7781 },
  { code: 'EWR', city: 'Newark', country: 'United States', lat: 40.6895, lng: -74.1745 },
  { code: 'BOS', city: 'Boston', country: 'United States', lat: 42.3656, lng: -71.0096 },
  { code: 'IAD', city: 'Washington DC', country: 'United States', lat: 38.9531, lng: -77.4565 },
  { code: 'MIA', city: 'Miami', country: 'United States', lat: 25.7959, lng: -80.287 },
  { code: 'MCO', city: 'Orlando', country: 'United States', lat: 28.4312, lng: -81.3081 },
  { code: 'ATL', city: 'Atlanta', country: 'United States', lat: 33.6407, lng: -84.4277 },
  { code: 'ORD', city: 'Chicago', country: 'United States', lat: 41.9742, lng: -87.9073 },
  { code: 'DFW', city: 'Dallas', country: 'United States', lat: 32.8998, lng: -97.0403 },
  { code: 'IAH', city: 'Houston', country: 'United States', lat: 29.9902, lng: -95.3368 },
  { code: 'DEN', city: 'Denver', country: 'United States', lat: 39.8561, lng: -104.6737 },
  { code: 'PHX', city: 'Phoenix', country: 'United States', lat: 33.4373, lng: -112.0078 },
  { code: 'LAS', city: 'Las Vegas', country: 'United States', lat: 36.084, lng: -115.1537 },
  { code: 'LAX', city: 'Los Angeles', country: 'United States', lat: 33.9416, lng: -118.4085 },
  { code: 'SFO', city: 'San Francisco', country: 'United States', lat: 37.6213, lng: -122.379 },
  { code: 'SEA', city: 'Seattle', country: 'United States', lat: 47.4502, lng: -122.3088 },
  { code: 'SAN', city: 'San Diego', country: 'United States', lat: 32.7338, lng: -117.1933 },
  { code: 'AUS', city: 'Austin', country: 'United States', lat: 30.1975, lng: -97.6664 },
  { code: 'MSY', city: 'New Orleans', country: 'United States', lat: 29.9934, lng: -90.258 },
  { code: 'HNL', city: 'Honolulu', country: 'United States', lat: 21.3187, lng: -157.9225 },
  { code: 'ANC', city: 'Anchorage', country: 'United States', lat: 61.1743, lng: -149.9962 },
  { code: 'YYZ', city: 'Toronto', country: 'Canada', lat: 43.6777, lng: -79.6248 },
  { code: 'YVR', city: 'Vancouver', country: 'Canada', lat: 49.1967, lng: -123.1815 },
  { code: 'YUL', city: 'Montreal', country: 'Canada', lat: 45.4706, lng: -73.7408 },
  { code: 'YYC', city: 'Calgary', country: 'Canada', lat: 51.1215, lng: -114.0076 },
  { code: 'MEX', city: 'Mexico City', country: 'Mexico', lat: 19.4363, lng: -99.0721 },
  { code: 'CUN', city: 'Cancún', country: 'Mexico', lat: 21.0365, lng: -86.8771 },
  { code: 'GDL', city: 'Guadalajara', country: 'Mexico', lat: 20.5218, lng: -103.3112 },
  { code: 'SJO', city: 'San José', country: 'Costa Rica', lat: 9.9939, lng: -84.2088 },
  { code: 'PTY', city: 'Panama City', country: 'Panama', lat: 9.0714, lng: -79.3835 },
  { code: 'HAV', city: 'Havana', country: 'Cuba', lat: 22.9892, lng: -82.4091 },
  { code: 'SJU', city: 'San Juan', country: 'Puerto Rico', lat: 18.4394, lng: -66.0018 },

  // South America
  { code: 'BOG', city: 'Bogotá', country: 'Colombia', lat: 4.7016, lng: -74.1469 },
  { code: 'MDE', city: 'Medellín', country: 'Colombia', lat: 6.1645, lng: -75.4231 },
  { code: 'LIM', city: 'Lima', country: 'Peru', lat: -12.0219, lng: -77.1143 },
  { code: 'CUZ', city: 'Cusco', country: 'Peru', lat: -13.5357, lng: -71.9388 },
  { code: 'UIO', city: 'Quito', country: 'Ecuador', lat: -0.1292, lng: -78.3575 },
  { code: 'SCL', city: 'Santiago', country: 'Chile', lat: -33.393, lng: -70.7858 },
  { code: 'EZE', city: 'Buenos Aires', country: 'Argentina', lat: -34.8222, lng: -58.5358 },
  { code: 'USH', city: 'Ushuaia', country: 'Argentina', lat: -54.8433, lng: -68.2958 },
  { code: 'GRU', city: 'São Paulo', country: 'Brazil', lat: -23.4356, lng: -46.4731 },
  { code: 'GIG', city: 'Rio de Janeiro', country: 'Brazil', lat: -22.809, lng: -43.2506 },
  { code: 'MVD', city: 'Montevideo', country: 'Uruguay', lat: -34.8384, lng: -56.0308 },
];

export const AIRPORT_BY_CODE = Object.fromEntries(AIRPORTS.map((a) => [a.code, a]));

export function findAirport(code) {
  if (!code) return null;
  return AIRPORT_BY_CODE[code.trim().toUpperCase()] || null;
}

export function searchAirports(query, limit = 8) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return AIRPORTS.slice(0, limit);
  const exact = [];
  const starts = [];
  const contains = [];
  for (const a of AIRPORTS) {
    const code = a.code.toLowerCase();
    const city = a.city.toLowerCase();
    const country = a.country.toLowerCase();
    if (code === q) exact.push(a);
    else if (code.startsWith(q) || city.startsWith(q)) starts.push(a);
    else if (city.includes(q) || country.includes(q) || code.includes(q)) contains.push(a);
  }
  return [...exact, ...starts, ...contains].slice(0, limit);
}

/**
 * Formats a short label from airport object (keeps reel labels clean & punchy).
 */
export function shortCityName(airport) {
  if (!airport) return '';
  return airport.city
    .replace(' Heathrow', '')
    .replace(' Gatwick', '')
    .replace(' Narita', '')
    .replace(' Haneda', '')
    .replace(' Orly', '')
    .replace(' JFK', '');
}
