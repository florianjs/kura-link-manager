export interface IpData {
  ip: string;
  isp: string;
  city?: string;
  country?: string;
  countryCode?: string;
}

// User specified HTTP is mandatory for this API
const API_URL = 'http://ip-api.com/json';

interface IpApiResponse {
  status: string;
  country: string;
  countryCode: string;
  region: string;
  regionName: string;
  city: string;
  zip: string;
  lat: number;
  lon: number;
  timezone: string;
  isp: string;
  org: string;
  as: string;
  query: string; // The IP address
}

export async function fetchIpData(): Promise<IpData | null> {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error('IP API error');

    const data: IpApiResponse = await response.json();
    return {
      ip: data.query,
      isp: data.isp || data.org, // Fallback to org if ISP is empty
      city: data.city,
      country: data.country,
      countryCode: data.countryCode.toLowerCase(), // flag-icons uses lowercase
    };
  } catch (error) {
    console.error('Error fetching IP data:', error);
    return null;
  }
}
