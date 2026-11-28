import test from 'node:test';
import assert from 'node:assert/strict';
import {combineGeo} from '../lib/geo-agreement.mjs';
import {databaseDate,freshGeoLite} from '../lib/geo-date.mjs';
const normalize=r=>({country:r.country||'Unknown',region:r.region||'Unknown',town:r.city||'Unknown'});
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
        "city": "Nanyuki"
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki"
      },
      "radiusKm": 10
    },
    "KE|Laikipia|Nanyuki"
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
        "city": "Nanyuki"
      },
      "radiusKm": 10
    },
    "KE|Unknown|Unknown"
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
        "city": "Nanyuki"
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki"
      },
      "radiusKm": 100
    },
    "KE|Unknown|Unknown"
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
        "city": "Nanyuki"
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki"
      },
      "radiusKm": 40
    },
    "KE|Laikipia|Unknown"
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
        "city": "Nanyuki"
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki"
      },
      "radiusKm": null
    },
    "KE|Laikipia|Unknown"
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
    "KE|Unknown|Unknown"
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
        "city": "Nanyuki"
      },
      "secondary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Rumuruti"
      },
      "radiusKm": 10
    },
    "KE|Laikipia|Unknown"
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
        "city": "Nanyuki"
      },
      "radiusKm": 10
    },
    "KE|Unknown|Unknown"
  ],
  [
    "missing sources",
    {},
    "Unknown|Unknown|Unknown"
  ],
  [
    "no edge country conflict",
    {
      "primary": {
        "country": "KE",
        "region": "Laikipia",
        "city": "Nanyuki"
      },
      "secondary": {
        "country": "UG"
      }
    },
    "Unknown|Unknown|Unknown"
  ]
];
for(const [name,input,expected] of cases)test(name,()=>{const {geo}=combineGeo(input,normalize);assert.equal([geo.country,geo.region,geo.town].join('|'),expected);});
test('metadata epoch seconds and milliseconds; stale data rejected',()=>{const t=Date.parse('2025-11-01T00:00:00Z');assert.equal(databaseDate(t/1000),'2025-11-01T00:00:00.000Z');assert.equal(databaseDate(t),'2025-11-01T00:00:00.000Z');assert.equal(freshGeoLite('2025-10-01T00:00:00Z',t),false);assert.equal(freshGeoLite('2025-10-30T00:00:00Z',t),true);});
