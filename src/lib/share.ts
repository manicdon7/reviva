import type { FeedPost, PublicProfile } from '@shared/api';
import { Share } from 'react-native';
import { activityLabel } from './activities';
import { appLink, bucketLink, groupInviteLink, meetupLink, postLink, profileLink, tagLink } from './links';

// Everything people share from Reviva carries a deep link, so a tap opens the right screen in the app
// (Android and iPhone), or a small web page with an Open in Reviva button for anyone without it.

const send = (message: string, url: string) =>
  // iOS shows the link as its own attachment; Android needs it in the text, so it is in both.
  Share.share({ message, url }).catch(() => {});

export const sharePost = (p: Pick<FeedPost, 'id' | 'author' | 'questTitle' | 'activity'>) =>
  send(
    `${p.author.name} just did "${p.questTitle ?? activityLabel(p.activity)}" on Reviva. ${postLink(p.id)}`,
    postLink(p.id),
  );

export const shareProfile = (p: Pick<PublicProfile, 'id' | 'name' | 'username'>) =>
  send(
    `Follow ${p.name}${p.username ? ` (@${p.username})` : ''} on Reviva. ${profileLink(p.id, p.username)}`,
    profileLink(p.id, p.username),
  );

export const shareMeetup = (m: { id: string; title: string; when: string; place: string; host: string }) =>
  send(
    `Join me at "${m.title}" on Reviva: ${m.when}, ${m.place}. Hosted by ${m.host}. ${meetupLink(m.id)}`,
    meetupLink(m.id),
  );

export const shareTag = (tag: string) =>
  send(`See what people are posting under #${tag} on Reviva. ${tagLink(tag)}`, tagLink(tag));

export const shareBucket = (owner: { id: string; name: string }, year: number) =>
  send(`${owner.name}'s ${year} bucket list on Reviva. ${bucketLink(owner.id)}`, bucketLink(owner.id));

export const shareGroupInvite = (name: string, code: string) =>
  send(`Join "${name}" on Reviva. ${groupInviteLink(code)}`, groupInviteLink(code));

/** A meetup you are going to, sent to someone you trust (safety). The link opens it in the app. */
export const shareMeetupPlan = (m: { id: string; title: string; when: string; place: string; host: string }) =>
  send(
    `I'm going to a Reviva meetup: ${m.title}, ${m.when}, at ${m.place}. Host: ${m.host}. ${meetupLink(m.id)}`,
    meetupLink(m.id),
  );

/** Invite someone to the app itself. */
export const shareApp = (from?: string) =>
  send(
    `${from ? `${from} invites you to Reviva. ` : ''}Set a goal. Finish it. Meet the people doing the same. ${appLink()}`,
    appLink(),
  );
