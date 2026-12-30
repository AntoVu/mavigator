import type { IndoorBuildingData } from '@/types/map';

/**
 * GENERATED FILE -- do not edit by hand. Rebuild with `npm run import:osm`.
 * Built from src/data/indoor-edits.json, traced in the Indoor Digitizer.
 *
 * Which buildings have an indoor map, and how to load one (src/data/indoor/<poiId>.ts: its
 * hallways, doors, stairs and floor plans). `links`: buildings a door leads straight into.
 * `amenities`: the items it has (vending, water, restroom-men...), so "nearest" loads only those.
 * Load through src/routing/campus-graph.ts, not directly.
 */
export const INDOOR_BUILDINGS: Record<string, { links: string[]; amenities?: string[]; load: () => Promise<{ default: IndoorBuildingData }> }> = {
  'academic-aerodynamics-research-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-aerodynamics-research-building') },
  'academic-amphibian-and-reptile-diversity-research-center': { links: [], load: () => import('./indoor/academic-amphibian-and-reptile-diversity-research-center') },
  'academic-business-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-business-building') },
  'academic-cappa-building': { links: [], load: () => import('./indoor/academic-cappa-building') },
  'academic-carlisle-hall': { links: ['academic-ransom-hall'], load: () => import('./indoor/academic-carlisle-hall') },
  'academic-central-library': { links: [], amenities: ['other', 'restroom-men', 'restroom-women'], load: () => import('./indoor/academic-central-library') },
  'academic-chemistry-physics-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-chemistry-physics-building') },
  'academic-chemistry-research-building': { links: [], load: () => import('./indoor/academic-chemistry-research-building') },
  'academic-civil-engineering-laboratory-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-civil-engineering-laboratory-building') },
  'academic-college-hall': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-college-hall') },
  'academic-earth-and-environmental-sciences': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-earth-and-environmental-sciences') },
  'academic-engineering-lab-building': { links: [], amenities: ['restroom-all', 'restroom-men', 'restroom-women'], load: () => import('./indoor/academic-engineering-lab-building') },
  'academic-engineering-research-building': { links: [], amenities: ['restroom-all', 'restroom-men', 'restroom-women'], load: () => import('./indoor/academic-engineering-research-building') },
  'academic-fine-arts-building': { links: [], amenities: ['restroom-men', 'restroom-women', 'vending'], load: () => import('./indoor/academic-fine-arts-building') },
  'academic-general-academic-classroom-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-general-academic-classroom-building') },
  'academic-hammond-hall': { links: ['academic-trimble-hall'], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-hammond-hall') },
  'academic-life-science-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-life-science-building') },
  'academic-nanotech-building': { links: [], load: () => import('./indoor/academic-nanotech-building') },
  'academic-nedderman-hall': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-nedderman-hall') },
  'academic-physical-education-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-physical-education-building') },
  'academic-pickard-hall': { links: [], amenities: ['restroom-men', 'restroom-women', 'study'], load: () => import('./indoor/academic-pickard-hall') },
  'academic-preston-hall': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-preston-hall') },
  'academic-ransom-hall': { links: ['academic-carlisle-hall'], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-ransom-hall') },
  'academic-school-of-social-work-and-smart-hospital': { links: [], load: () => import('./indoor/academic-school-of-social-work-and-smart-hospital') },
  'academic-science-hall': { links: [], load: () => import('./indoor/academic-science-hall') },
  'academic-seir-building': { links: [], amenities: ['restroom-all', 'restroom-men', 'restroom-women'], load: () => import('./indoor/academic-seir-building') },
  'academic-studio-arts-center': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-studio-arts-center') },
  'academic-trimble-hall': { links: ['academic-hammond-hall'], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-trimble-hall') },
  'academic-university-hall': { links: [], amenities: ['restroom-men', 'restroom-women', 'vending'], load: () => import('./indoor/academic-university-hall') },
  'academic-woolf-hall': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/academic-woolf-hall') },
  'administration-dan-dipert-welcome-center': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/administration-dan-dipert-welcome-center') },
  'administration-environmental-health-and-safety': { links: [], load: () => import('./indoor/administration-environmental-health-and-safety') },
  'administration-library-collections-depository': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/administration-library-collections-depository') },
  'administration-swift-center': { links: [], amenities: ['restroom-men'], load: () => import('./indoor/administration-swift-center') },
  'administration-texas-hall': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/administration-texas-hall') },
  'administration-thermal-energy-plant': { links: [], load: () => import('./indoor/administration-thermal-energy-plant') },
  'administration-trinity-hall': { links: [], amenities: ['restroom-all', 'restroom-men', 'restroom-women'], load: () => import('./indoor/administration-trinity-hall') },
  'administration-university-administration-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/administration-university-administration-building') },
  'administration-uta-police-department': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/administration-uta-police-department') },
  'administration-wetsel-building': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/administration-wetsel-building') },
  'apartment-the-heights-on-pecan': { links: [], load: () => import('./indoor/apartment-the-heights-on-pecan') },
  'apartment-the-lofts': { links: [], load: () => import('./indoor/apartment-the-lofts') },
  'outdoor-college-park-center': { links: [], amenities: ['restroom-all', 'restroom-men', 'restroom-women'], load: () => import('./indoor/outdoor-college-park-center') },
  'outdoor-maverick-activities-center': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/outdoor-maverick-activities-center') },
  'residence-arlington-hall': { links: [], amenities: ['study', 'vending'], load: () => import('./indoor/residence-arlington-hall') },
  'residence-kalpana-chawla-hall': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/residence-kalpana-chawla-hall') },
  'residence-vandergriff-hall': { links: [], amenities: ['restroom-men', 'restroom-women'], load: () => import('./indoor/residence-vandergriff-hall') },
  'residence-west-hall': { links: [], amenities: ['restroom-all'], load: () => import('./indoor/residence-west-hall') },
  'student-health-center': { links: [], load: () => import('./indoor/student-health-center') },
  'student-university-center': { links: [], amenities: ['other', 'restroom-men', 'restroom-women'], load: () => import('./indoor/student-university-center') },
};
