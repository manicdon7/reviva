import type { Activity } from '@shared/api';

/** Starting points for a bucket list, so an empty one is never a blank page. */
export const BUCKET_IDEAS: { title: string; activity: Activity | null }[] = [
  { title: 'Watch the sunrise from a hilltop', activity: 'sunrise watching' },
  { title: 'Swim in the sea', activity: 'swimming' },
  { title: 'Run a 10K', activity: 'running' },
  { title: 'Learn to cook one dish really well', activity: 'cooking' },
  { title: 'Finish a book a month', activity: 'reading' },
  { title: 'Go on a weekend trek', activity: 'hiking' },
  { title: 'Take a pottery class', activity: 'pottery' },
  { title: 'Ride 50 km in a day', activity: 'cycling' },
  { title: 'Perform at an open mic', activity: 'singing' },
  { title: 'Volunteer for a cause I care about', activity: 'volunteering' },
  { title: 'Learn 100 words of a new language', activity: 'language learning' },
  { title: 'Spend a day without my phone', activity: 'digital detox' },
];
