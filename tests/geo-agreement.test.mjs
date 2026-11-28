import test from 'node:test';
import assert from 'node:assert/strict';
import {combineGeo} from '../lib/geo-agreement.mjs';
import {databaseDate,freshGeoLite} from '../lib/geo-date.mjs';
const normalize=r=>({country:r.country||'Unknown',region:r.region||'Unknown',town:r.city||'Unknown',boundaryContained:r.boundaryContained});
const cases=[
  [
    "agreement",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "radiusKm": 10
    },
    "KE|Laikipia|Nanyuki",
    "supported"
  ],
  [
    "county conflict",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "KE",
        "region": "Nairobi",
        "city": "Nairobi"
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "radiusKm": 10
    },
    "KE|Unknown|Unknown",
    "uncertain"
  ],
  [
    "large radius",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "radiusKm": 100
    },
    "KE|Laikipia|Unknown",
    "estimated"
  ],
  [
    "medium radius",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "radiusKm": 40
    },
    "KE|Laikipia|Nanyuki",
    "supported"
  ],
  [
    "missing radius",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "radiusKm": null
    },
    "KE|Laikipia|Nanyuki",
    "supported"
  ],
  [
    "single source",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "KE",
        "region": "Nairobi",
        "city": "Nairobi"
      }
    },
    "KE|Nairobi|Nairobi",
    "estimated"
  ],
  [
    "town conflict",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Rumuruti",
        "boundaryContained": true
      },
      "radiusKm": 10
    },
    "KE|Laikipia|Unknown",
    "uncertain"
  ],
  [
    "country conflict",
    {
      "edge": {
        "country": "KE"
      },
      "primary": {
        "country": "UG",
        "region": "Central",
        "city": "Kampala"
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "radiusKm": 10
    },
    "KE|Unknown|Unknown",
    "uncertain"
  ],
  [
    "missing sources",
    {},
    "Unknown|Unknown|Unknown",
    "unavailable"
  ],
  [
    "no edge country conflict",
    {
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki",
        "boundaryContained": true
      },
      "secondary": {
        "country": "UG"
      }
    },
    "Unknown|Unknown|Unknown",
    "uncertain"
  ],
  [
    "country only",
    {
      "edge": {
        "country": "KE"
      }
    },
    "KE|Unknown|Unknown",
    "uncertain"
  ],
  [
    "single approximate town",
    {
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki"
      }
    },
    "KE|Laikipia|Nanyuki",
    "estimated"
  ]
];
for(const [name,input,expected,quality] of cases)test(name,()=>{const got=combineGeo(input,normalize);assert.equal([got.geo.country,got.geo.region,got.geo.town].join('|'),expected);assert.equal(got.quality,quality);});
test('metadata epoch seconds and milliseconds; stale data rejected',()=>{const t=Date.parse('2025-11-01T00:00:00Z');assert.equal(databaseDate(t/1000),'2025-11-01T00:00:00.000Z');assert.equal(databaseDate(t),'2025-11-01T00:00:00.000Z');assert.equal(freshGeoLite('2025-10-01T00:00:00Z',t),false);assert.equal(freshGeoLite('2025-10-30T00:00:00Z',t),true);});
